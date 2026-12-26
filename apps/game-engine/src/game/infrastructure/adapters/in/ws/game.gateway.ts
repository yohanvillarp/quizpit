import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Inject, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WS_CLIENT_EVENTS, WS_SERVER_EVENTS } from '@quizpit/contracts';
import { GameService } from '@/game/application/services/game.service';
import { PowerService } from '@/game/application/services/power.service';
import {
  QUIZ_CATALOG_PORT,
  type IQuizCatalogPort,
} from '@/game/domain/ports/out/quiz-catalog.port';
import { MatchLoopScheduler } from './match-loop.scheduler';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly lastEmoteTime: Map<string, number> = new Map();
  private readonly EMOTE_COOLDOWN_MS = 1500;
  private readonly logger = new Logger(GameGateway.name);

  constructor(
    private readonly gameService: GameService,
    private readonly powerService: PowerService,
    private readonly matchLoopScheduler: MatchLoopScheduler,
    @Inject(QUIZ_CATALOG_PORT)
    private readonly quizCatalog: IQuizCatalogPort,
  ) {
    this.gameService.roomDestroyed$.subscribe(({ roomId, message }) => {
      this.matchLoopScheduler.clearRoomTimer(roomId);
      this.server?.to(roomId).emit(WS_SERVER_EVENTS.ROOM_DESTROYED, {
        roomId,
        message,
      });
    });

    this.gameService.quizReady$.subscribe(({ roomId }) => {
      this.server?.to(roomId).emit(WS_SERVER_EVENTS.QUIZ_READY, {});
      try {
        const room = this.gameService.getRoom(roomId);
        this.server?.to(roomId).emit(WS_SERVER_EVENTS.ROOM_STATE, {
          ...room,
          players: Array.from(room.players.values()),
        });
      } catch {
        // Room already removed
      }
    });
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    const result = this.gameService.handleDisconnect(client.id);
    if (!result) return;

    const { room, player } = result;
    this.server.to(room.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
      roomId: room.roomId,
      players: Array.from(room.players.values()),
    });

    setTimeout(() => {
      const removeResult = this.gameService.removePlayerDefinitively(
        room.roomId,
        player.deviceId,
      );
      if (!removeResult) return;

      const { room: updatedRoom, destroyed } = removeResult;
      if (destroyed) {
        this.server
          .to(updatedRoom.roomId)
          .emit(WS_SERVER_EVENTS.ROOM_DESTROYED, {
            roomId: updatedRoom.roomId,
            message: 'El creador de la sala se ha desconectado.',
          });
      } else {
        this.server.to(updatedRoom.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
          deviceId: player.deviceId,
          players: Array.from(updatedRoom.players.values()),
        });
      }
    }, 20000);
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
    payload: { roomId: string; sourceId: string; targetId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const room = this.gameService.getRoom(payload.roomId);
      const result = this.powerService.activatePower(room, payload);

      result.broadcastEvents?.forEach((evt) => {
        this.server.to(payload.roomId).emit(evt.event, evt.data);
      });
      result.unicastEvents?.forEach((evt) => {
        this.server.to(evt.socketId).emit(evt.event, evt.data);
      });

      const roomPayload = {
        ...room,
        players: Array.from(room.players.values()),
      };
      this.server
        .to(payload.roomId)
        .emit(WS_SERVER_EVENTS.ROOM_STATE, { room: roomPayload });
    } catch (error: any) {
      this.logger.error(`Error activating power: ${error.message}`);
      client.emit(WS_SERVER_EVENTS.ERROR, {
        message: error.message || 'Error activando el poder',
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.PLAYER_ACTION)
  handlePlayerAction(
    @MessageBody()
    payload: {
      roomId: string;
      actionType: string;
      senderId: string;
      targetId?: string;
      payload?: string;
    },
  ) {
    if (payload.actionType === 'emote') {
      const now = Date.now();
      const lastTime = this.lastEmoteTime.get(payload.senderId) || 0;
      if (now - lastTime < this.EMOTE_COOLDOWN_MS) return;
      this.lastEmoteTime.set(payload.senderId, now);

      try {
        const room = this.gameService.getRoom(payload.roomId);
        if (room.players.size <= 1) return;
        const player = room.players.get(payload.senderId);
        if (player?.emotesMuted) return;
      } catch {
        return;
      }
    }
    this.server
      .to(payload.roomId)
      .emit(WS_SERVER_EVENTS.PLAYER_ACTION_RECEIVED, payload);
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.TOGGLE_EMOTES)
  handleToggleEmotes(
    @MessageBody()
    payload: { roomId: string; hostId: string; targetId: string },
  ) {
    const room = this.gameService.toggleEmotesMuted(
      payload.roomId,
      payload.hostId,
      payload.targetId,
    );
    if (room) {
      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: payload.roomId,
        players: Array.from(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.CHANGE_AVATAR)
  handleChangeAvatar(
    @MessageBody()
    payload: { roomId: string; deviceId: string; avatarId: string },
  ) {
    const room = this.gameService.updatePlayerAvatar(
      payload.roomId,
      payload.deviceId,
      payload.avatarId,
    );
    if (room) {
      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: payload.roomId,
        players: Array.from(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.TRANSFER_HOST)
  handleTransferHost(
    @MessageBody()
    payload: { roomId: string; currentHostId: string; targetId: string },
  ) {
    const room = this.gameService.transferHost(
      payload.roomId,
      payload.currentHostId,
      payload.targetId,
    );
    if (room) {
      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_UPDATED, {
        roomId: payload.roomId,
        players: Array.from(room.players.values()),
      });
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.KICK_PLAYER)
  handleKickPlayer(
    @MessageBody()
    payload: { roomId: string; hostId: string; targetId: string },
  ) {
    const result = this.gameService.kickPlayer(
      payload.roomId,
      payload.hostId,
      payload.targetId,
    );
    if (!result) return;

    const { room, socketIdToKick } = result;
    this.server.to(socketIdToKick).emit(WS_SERVER_EVENTS.YOU_WERE_KICKED);
    this.server.sockets.sockets.get(socketIdToKick)?.disconnect(true);
    this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
      roomId: payload.roomId,
      players: Array.from(room.players.values()),
    });
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.BAN_PLAYER)
  handleBanPlayer(
    @MessageBody()
    payload: { roomId: string; hostId: string; targetId: string },
  ) {
    const result = this.gameService.banPlayer(
      payload.roomId,
      payload.hostId,
      payload.targetId,
    );
    if (!result) return;

    const { room, socketIdToBan } = result;
    this.server.to(socketIdToBan).emit(WS_SERVER_EVENTS.YOU_WERE_BANNED);
    this.server.sockets.sockets.get(socketIdToBan)?.disconnect(true);
    this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
      roomId: payload.roomId,
      players: Array.from(room.players.values()),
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
    @MessageBody() payload: { roomId: string; deviceId: string },
  ) {
    const removeResult = this.gameService.removePlayerDefinitively(
      payload.roomId,
      payload.deviceId,
      true,
    );
    if (!removeResult) return;

    const { room: updatedRoom, destroyed } = removeResult;
    if (destroyed) {
      this.server.to(updatedRoom.roomId).emit(WS_SERVER_EVENTS.ROOM_DESTROYED, {
        roomId: updatedRoom.roomId,
        message: 'La sala ha sido destruida.',
      });
    } else {
      this.server.to(updatedRoom.roomId).emit(WS_SERVER_EVENTS.PLAYER_LEFT, {
        deviceId: payload.deviceId,
        players: Array.from(updatedRoom.players.values()),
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
      if (!payload.deviceId) throw new Error('deviceId requerido');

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
      client.join(payload.roomId);

      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_JOINED, {
        roomId: payload.roomId,
        players: Array.from(room.players.values()),
      });

      let safeQuestion: any = null;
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
    } catch (error: any) {
      return { status: 'error', message: error.message };
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.DESTROY_ROOM)
  handleDestroyRoom(
    @MessageBody() payload: { roomId: string; hostId: string },
  ) {
    try {
      const room = this.gameService.getRoom(payload.roomId);
      if (room.hostId !== payload.hostId) return;

      this.server
        .to(payload.roomId)
        .emit(WS_SERVER_EVENTS.ROOM_DESTROYED, {
          message: 'La sala ha sido cerrada por el Host.',
        });
      this.server.socketsLeave(payload.roomId);
      this.gameService.destroyRoom(payload.roomId);
    } catch {
      // Room already removed
    }
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.START_GAME)
  handleStartGame(@MessageBody() payload: { roomId: string; hostId: string }) {
    const room = this.gameService.startGame(payload.roomId, payload.hostId);
    if (!room) return;

    this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.GAME_STARTED, {
      status: room.status,
      endTime: room.currentEndTime,
      currentQuestionIndex: room.currentQuestionIndex,
    });

    this.matchLoopScheduler.runGameLoop(this.server, payload.roomId);
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.SUBMIT_ANSWER)
  handleSubmitAnswer(
    @MessageBody()
    payload: { roomId: string; deviceId: string; answerId: string },
  ) {
    const result = this.gameService.submitAnswer(
      payload.roomId,
      payload.deviceId,
      payload.answerId,
    );
    if (!result) return { status: 'error' };

    this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.PLAYER_ANSWERED, {
      deviceId: payload.deviceId,
      isCorrect: result.isCorrect,
      points: result.points,
    });

    this.matchLoopScheduler.expediteQuestionEnd(this.server, payload.roomId);
    this.notifyAnswerSpies(payload.roomId, payload.deviceId, payload.answerId);

    return {
      status: 'success',
      points: result.points,
      isCorrect: result.isCorrect,
    };
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.RETURN_TO_LOBBY)
  handleReturnToLobby(
    @MessageBody() payload: { roomId: string; hostId: string },
  ) {
    const room = this.gameService.resetRoomToLobby(
      payload.roomId,
      payload.hostId,
    );
    if (!room) {
      return { status: 'error', message: 'No autorizado o sala no encontrada' };
    }

    this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.ROOM_RESET_TO_LOBBY, {
      status: room.status,
      players: Array.from(room.players.values()),
    });
    return { status: 'success' };
  }

  @SubscribeMessage(WS_CLIENT_EVENTS.UPDATE_CATEGORY)
  async handleUpdateCategory(
    @MessageBody()
    payload: { roomId: string; hostId: string; categoryId: string },
  ) {
    try {
      const selection = await this.quizCatalog.fetchQuestionsForRoom({
        categoryId: payload.categoryId,
        questionCount: 10,
      });

      const room = this.gameService.updateRoomCategory(
        payload.roomId,
        payload.hostId,
        selection.categoryName,
        selection.questions,
      );

      if (!room) {
        return {
          status: 'error',
          message: 'No autorizado o sala no encontrada',
        };
      }

      this.server.to(payload.roomId).emit(WS_SERVER_EVENTS.CATEGORY_UPDATED, {
        categoryName: room.categoryName,
      });
      return { status: 'success', categoryName: room.categoryName };
    } catch (error: any) {
      this.logger.error(error);
      return { status: 'error', message: error.message };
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
          player.activeEffects.includes(`thief_active_on_${answeringDeviceId}`) ||
          player.activeEffects.includes(`loyalty_active_for_${answeringDeviceId}`)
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
