import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Inject, Logger, OnModuleDestroy } from '@nestjs/common';
import type { Subscription } from 'rxjs';
import { Server, Socket } from 'socket.io';
import { WS_CLIENT_EVENTS, WS_SERVER_EVENTS } from '@quizpit/contracts';
import { GameService } from '@/game/application/services/game.service';
import { PowerService } from '@/game/application/services/power.service';
import {
  QUIZ_CATALOG_PORT,
  type IQuizCatalogPort,
} from '@/game/domain/ports/out/quiz-catalog.port';
import { resolveCorsOrigins } from '@/shared/infrastructure/config/cors.config';
import { MatchLoopScheduler } from './match-loop.scheduler';
import { sanitizePlayers, sanitizeRoomState } from './room-payload.mapper';

interface SocketSession {
  roomId: string;
  deviceId: string;
}

@WebSocketGateway({
  cors: {
    origin: resolveCorsOrigins(),
    credentials: true,
  },
})
export class GameGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server: Server;

  private readonly socketSessions: Map<string, SocketSession> = new Map();
  private readonly disconnectTimers: Map<string, NodeJS.Timeout> = new Map();
  private readonly lastEmoteTime: Map<string, number> = new Map();
  private readonly subscriptions: Subscription[] = [];
  private readonly EMOTE_COOLDOWN_MS = 1500;
  private readonly logger = new Logger(GameGateway.name);

  constructor(
    private readonly gameService: GameService,
    private readonly powerService: PowerService,
    private readonly matchLoopScheduler: MatchLoopScheduler,
    @Inject(QUIZ_CATALOG_PORT)
    private readonly quizCatalog: IQuizCatalogPort,
  ) {
    this.subscriptions.push(
      this.gameService.roomDestroyed$.subscribe(({ roomId, message }) => {
        this.matchLoopScheduler.clearRoomTimer(roomId);
        this.clearRoomSessions(roomId);
        this.server?.to(roomId).emit(WS_SERVER_EVENTS.ROOM_DESTROYED, {
          roomId,
          message,
        });
      }),
    );

    this.subscriptions.push(
      this.gameService.quizReady$.subscribe(({ roomId }) => {
        this.server?.to(roomId).emit(WS_SERVER_EVENTS.QUIZ_READY, {});
        try {
          const room = this.gameService.getRoom(roomId);
          this.server
            ?.to(roomId)
            .emit(WS_SERVER_EVENTS.ROOM_STATE, sanitizeRoomState(room));
        } catch {
          // Room already removed
        }
      }),
    );
  }

  onModuleDestroy(): void {
    for (const sub of this.subscriptions) {
      sub.unsubscribe();
    }
    this.subscriptions.length = 0;

    for (const timeoutId of this.disconnectTimers.values()) {
      clearTimeout(timeoutId);
    }
    this.disconnectTimers.clear();
    this.socketSessions.clear();
    this.lastEmoteTime.clear();
  }

  private getSession(
    client: Socket,
    expectedRoomId?: string,
  ): SocketSession | null {
    const session = this.socketSessions.get(client.id);
    if (!session) return null;
    if (expectedRoomId && session.roomId !== expectedRoomId) return null;
    return session;
  }

  private clearRoomSessions(roomId: string): void {
    for (const [socketId, session] of this.socketSessions.entries()) {
      if (session.roomId === roomId) {
        this.socketSessions.delete(socketId);
      }
    }
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.socketSessions.delete(client.id);

    const result = this.gameService.handleDisconnect(client.id);
    if (!result) return;

    const { room, player } = result;
    this.server.to(room.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
      roomId: room.roomId,
      players: sanitizePlayers(room.players.values()),
    });

    const timerKey = `${room.roomId}:${player.deviceId}`;
    const existingTimer = this.disconnectTimers.get(timerKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timeoutId = setTimeout(() => {
      this.disconnectTimers.delete(timerKey);
      const removeResult = this.gameService.removePlayerDefinitively(
        room.roomId,
        player.deviceId,
      );
      if (!removeResult) return;

      const { room: updatedRoom, destroyed } = removeResult;
      if (destroyed) {
        this.clearRoomSessions(updatedRoom.roomId);
      } else {
        this.server.to(updatedRoom.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
          deviceId: player.deviceId,
          players: sanitizePlayers(updatedRoom.players.values()),
        });
      }
    }, 20000);
    this.disconnectTimers.set(timerKey, timeoutId);
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.PING_TIME)
  handlePingTime(
    @MessageBody() payload: { clientTime: number },
    @ConnectedSocket() client: Socket,
  ) {
    client.emit(WS_SERVER_EVENTS.PONG_TIME, {
      clientTime: payload.clientTime,
      serverTime: Date.now(),
    });
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.USE_POWER)
  handleUsePower(
    @MessageBody()
    payload: { roomId: string; sourceId?: string; targetId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) {
      client.emit(WS_SERVER_EVENTS.ERROR, {
        message: 'Sesion no autorizada para activar poderes.',
      });
      return;
    }

    try {
      const room = this.gameService.getRoom(session.roomId);
      const result = this.powerService.activatePower(room, {
        roomId: session.roomId,
        sourceId: session.deviceId,
        targetId: payload?.targetId,
      });

      result.broadcastEvents?.forEach((evt) => {
        this.server.to(session.roomId).emit(evt.event, evt.data);
      });
      result.unicastEvents?.forEach((evt) => {
        this.server.to(evt.socketId).emit(evt.event, evt.data);
      });

      this.server
        .to(session.roomId)
        .emit(WS_SERVER_EVENTS.ROOM_STATE, { room: sanitizeRoomState(room) });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Error activando el poder';
      this.logger.error(`Error activating power: ${message}`);
      client.emit(WS_SERVER_EVENTS.ERROR, { message });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.PLAYER_ACTION)
  handlePlayerAction(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      roomId: string;
      actionType: string;
      senderId?: string;
      targetId?: string;
      payload?: string;
    },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    if (payload.actionType === 'emote') {
      const now = Date.now();
      const lastTime = this.lastEmoteTime.get(session.deviceId) || 0;
      if (now - lastTime < this.EMOTE_COOLDOWN_MS) return;
      if (this.lastEmoteTime.size > 1000) {
        for (const [key, ts] of this.lastEmoteTime.entries()) {
          if (now - ts > this.EMOTE_COOLDOWN_MS * 10) {
            this.lastEmoteTime.delete(key);
          }
        }
      }
      this.lastEmoteTime.set(session.deviceId, now);

      try {
        const room = this.gameService.getRoom(session.roomId);
        if (room.players.size <= 1) return;
        const player = room.players.get(session.deviceId);
        if (player?.emotesMuted) return;
      } catch {
        return;
      }
    }

    this.server
      .to(session.roomId)
      .emit(WS_SERVER_EVENTS.PLAYER_ACTION_RECEIVED, {
        roomId: session.roomId,
        actionType: payload.actionType,
        senderId: session.deviceId,
        targetId: payload.targetId,
        payload: payload.payload,
      });
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.TOGGLE_EMOTES)
  handleToggleEmotes(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; hostId?: string; targetId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const room = this.gameService.toggleEmotesMuted(
      session.roomId,
      session.deviceId,
      payload.targetId,
    );
    if (room) {
      this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: session.roomId,
        players: sanitizePlayers(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.CHANGE_AVATAR)
  handleChangeAvatar(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; deviceId?: string; avatarId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const room = this.gameService.updatePlayerAvatar(
      session.roomId,
      session.deviceId,
      payload.avatarId,
    );
    if (room) {
      this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: session.roomId,
        players: sanitizePlayers(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.TRANSFER_HOST)
  handleTransferHost(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; currentHostId?: string; targetId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const room = this.gameService.transferHost(
      session.roomId,
      session.deviceId,
      payload.targetId,
    );
    if (room) {
      this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: session.roomId,
        players: sanitizePlayers(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.KICK_PLAYER)
  handleKickPlayer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; hostId?: string; targetId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const result = this.gameService.kickPlayer(
      session.roomId,
      session.deviceId,
      payload.targetId,
    );
    if (!result) return;

    const { room, socketIdToKick } = result;
    this.socketSessions.delete(socketIdToKick);
    this.server.to(socketIdToKick).emit(WS_SERVER_EVENTS.YOU_WERE_KICKED);
    this.server.sockets.sockets.get(socketIdToKick)?.disconnect(true);
    this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
      roomId: session.roomId,
      players: sanitizePlayers(room.players.values()),
    });
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.BAN_PLAYER)
  handleBanPlayer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; hostId?: string; targetId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const result = this.gameService.banPlayer(
      session.roomId,
      session.deviceId,
      payload.targetId,
    );
    if (!result) return;

    const { room, socketIdToBan } = result;
    this.socketSessions.delete(socketIdToBan);
    this.server.to(socketIdToBan).emit(WS_SERVER_EVENTS.YOU_WERE_BANNED);
    this.server.sockets.sockets.get(socketIdToBan)?.disconnect(true);
    this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
      roomId: session.roomId,
      players: sanitizePlayers(room.players.values()),
    });
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.CHECK_ROOM)
  handleCheckRoom(
    @MessageBody() payload: { roomId: string; deviceId?: string },
  ) {
    try {
      const room = this.gameService.getRoom(payload.roomId);
      const isBanned = Boolean(
        payload.deviceId && room.bannedDeviceIds.has(payload.deviceId),
      );
      return { exists: true, isBanned };
    } catch {
      return { exists: false, isBanned: false };
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.LEAVE_ROOM)
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; deviceId?: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    this.socketSessions.delete(client.id);
    const removeResult = this.gameService.removePlayerDefinitively(
      session.roomId,
      session.deviceId,
      true,
    );
    if (!removeResult) return;

    const { room: updatedRoom, destroyed } = removeResult;
    if (destroyed) {
      this.clearRoomSessions(updatedRoom.roomId);
    } else {
      this.server.to(updatedRoom.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
        deviceId: session.deviceId,
        players: sanitizePlayers(updatedRoom.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.JOIN_ROOM)
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      roomId: string;
      name: string;
      avatarId: string;
      deviceId: string;
    },
  ) {
    try {
      if (!payload?.deviceId) throw new Error('deviceId requerido');

      const ipAddress =
        (client.handshake.headers['x-forwarded-for'] as string) ||
        client.handshake.address;

      const room = this.gameService.addPlayerToRoom(
        payload.roomId,
        client.id,
        payload.name,
        payload.avatarId,
        payload.deviceId,
        ipAddress,
      );
      const myPlayer = room.players.get(payload.deviceId);
      this.socketSessions.set(client.id, {
        roomId: payload.roomId,
        deviceId: payload.deviceId,
      });
      void client.join(payload.roomId);

      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_JOINED, {
        roomId: payload.roomId,
        players: sanitizePlayers(room.players.values()),
      });

      let safeQuestion: {
        id: string;
        text: string;
        timeLimit: number;
        options: Array<{ id: string; text: string }>;
      } | null = null;
      if (
        room.status === 'QUESTION' &&
        room.questions &&
        room.questions.length > room.currentQuestionIndex
      ) {
        const currentQ = room.questions[room.currentQuestionIndex];
        safeQuestion = {
          id: currentQ.id,
          text: currentQ.text,
          timeLimit: currentQ.timeLimit,
          options: currentQ.options.map((o) => ({ id: o.id, text: o.text })),
        };
      }

      return {
        status: 'success',
        roomId: payload.roomId,
        isHost: myPlayer?.isHost || false,
        categoryName: room.categoryName,
        quizDescription: room.quizDescription,
        gameModeId: room.gameModeId,
        gameStatus: room.status,
        currentQuestionIndex: room.currentQuestionIndex,
        endTime: room.currentEndTime,
        currentQuestion: safeQuestion,
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo unir a la sala';
      return { status: 'error', message };
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.DESTROY_ROOM)
  handleDestroyRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; hostId?: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    try {
      const room = this.gameService.getRoom(session.roomId);
      if (room.hostId !== session.deviceId) return;

      this.clearRoomSessions(session.roomId);
      this.gameService.destroyRoom(
        session.roomId,
        'La sala ha sido cerrada por el Host.',
      );
      this.server.socketsLeave(session.roomId);
    } catch {
      // Room already removed
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.START_GAME)
  handleStartGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; hostId?: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return;

    const room = this.gameService.startGame(session.roomId, session.deviceId);
    if (!room) return;

    this.server.to(session.roomId).emit(WS_SERVER_EVENTS.GAME_STARTED, {
      status: room.status,
      endTime: room.currentEndTime,
      currentQuestionIndex: room.currentQuestionIndex,
    });

    this.matchLoopScheduler.runGameLoop(this.server, session.roomId);
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.SUBMIT_ANSWER)
  handleSubmitAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; deviceId?: string; answerId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) return { status: 'error', message: 'Sesion no autorizada' };

    const result = this.gameService.submitAnswer(
      session.roomId,
      session.deviceId,
      payload.answerId,
    );
    if (!result) return { status: 'error' };

    this.server.to(session.roomId).emit(WS_SERVER_EVENTS.PLAYER_ANSWERED, {
      deviceId: session.deviceId,
    });

    this.matchLoopScheduler.expediteQuestionEnd(this.server, session.roomId);
    this.notifyAnswerSpies(session.roomId, session.deviceId, payload.answerId);

    return {
      status: 'success',
      points: result.points,
      isCorrect: result.isCorrect,
    };
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.RETURN_TO_LOBBY)
  handleReturnToLobby(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; hostId?: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) {
      return { status: 'error', message: 'No autorizado o sala no encontrada' };
    }

    const room = this.gameService.resetRoomToLobby(
      session.roomId,
      session.deviceId,
    );
    if (!room) {
      return { status: 'error', message: 'No autorizado o sala no encontrada' };
    }

    this.server
      .to(session.roomId)
      .emit(WS_SERVER_EVENTS.ROOM_RESET_TO_LOBBY, {
        status: room.status,
        players: sanitizePlayers(room.players.values()),
      });
    return { status: 'success' };
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.UPDATE_CATEGORY)
  async handleUpdateCategory(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { roomId: string; hostId?: string; categoryId: string },
  ) {
    const session = this.getSession(client, payload?.roomId);
    if (!session) {
      return { status: 'error', message: 'No autorizado o sala no encontrada' };
    }

    try {
      const selection = await this.quizCatalog.fetchQuestionsForRoom({
        categoryId: payload.categoryId,
        questionCount: 10,
      });

      const room = this.gameService.updateRoomCategory(
        session.roomId,
        session.deviceId,
        selection.categoryName,
        selection.questions,
      );

      if (!room) {
        return {
          status: 'error',
          message: 'No autorizado o sala no encontrada',
        };
      }

      this.server.to(session.roomId).emit(WS_SERVER_EVENTS.CATEGORY_UPDATED, {
        categoryName: room.categoryName,
      });
      return { status: 'success', categoryName: room.categoryName };
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Error actualizando categoria';
      this.logger.error(error);
      return { status: 'error', message };
    }
  }

  private notifyAnswerSpies(
    roomId: string,
    answeringDeviceId: string,
    answerId: string,
  ): void {
    try {
      const room = this.gameService.getRoom(roomId);
      for (const player of room.players.values()) {
        if (
          player.activeEffects.includes(
            `thief_active_on_${answeringDeviceId}`,
          ) ||
          player.activeEffects.includes(
            `loyalty_active_for_${answeringDeviceId}`,
          )
        ) {
          if (player.socketId) {
            this.server
              .to(player.socketId)
              .emit(WS_SERVER_EVENTS.THIEF_TARGET_ANSWERED, { answerId });
          }
        }

        const loyaltyEffect = player.activeEffects.find((e) =>
          e.startsWith('loyalty_active_for_'),
        );
        if (loyaltyEffect && player.deviceId === answeringDeviceId) {
          const targetId = loyaltyEffect.replace('loyalty_active_for_', '');
          const targetPlayer = room.players.get(targetId);
          if (targetPlayer?.socketId) {
            this.server
              .to(targetPlayer.socketId)
              .emit(WS_SERVER_EVENTS.THIEF_TARGET_ANSWERED, { answerId });
          }
        }
      }
    } catch {
      // Room no longer exists
    }
  }
}
