import { Injectable, NotFoundException, OnModuleDestroy, Optional } from '@nestjs/common';
import { Subject } from 'rxjs';
import { GAME_CONSTANTS } from '@/game/domain/game.constants';
import { BalanceRegistryService } from '@/game/application/services/balance-registry.service';
import type { GameModeId } from '@/game/domain/models/game-mode';
import {
  RoomAlreadyExistsException,
  type Player,
  type PublicRoomDto,
  type Question,
  type RoomState,
  type RoomVisibility,
} from '@/game/domain/models/room-state.model';

@Injectable()
export class RoomManagerService implements OnModuleDestroy {
  private readonly rooms: Map<string, RoomState> = new Map();
  private readonly activeHosts: Map<string, string> = new Map();
  private readonly roomCreationTimeouts: Map<string, NodeJS.Timeout> = new Map();
  private readonly lobbyIdleTimeouts: Map<string, NodeJS.Timeout> = new Map();

  public readonly roomDestroyed$ = new Subject<{
    roomId: string;
    message: string;
  }>();
  public readonly quizReady$ = new Subject<{ roomId: string }>();

  constructor(
    @Optional() private readonly balanceRegistry?: BalanceRegistryService,
  ) {}

  onModuleDestroy(): void {
    for (const timeoutId of this.roomCreationTimeouts.values()) {
      clearTimeout(timeoutId);
    }
    this.roomCreationTimeouts.clear();

    for (const timeoutId of this.lobbyIdleTimeouts.values()) {
      clearTimeout(timeoutId);
    }
    this.lobbyIdleTimeouts.clear();

    this.roomDestroyed$.complete();
    this.quizReady$.complete();
  }

  private generateRoomId(): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      let candidate = '';
      for (let i = 0; i < 6; i++) {
        candidate += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      if (!this.rooms.has(candidate)) {
        return candidate;
      }
    }
    return `${Date.now().toString(36).slice(-6).toUpperCase()}`;
  }

  private decrementIpCount(room: RoomState, ipAddress?: string): void {
    if (!ipAddress) return;
    const currentIpCount = room.ipTracker.get(ipAddress) || 0;
    if (currentIpCount <= 1) {
      room.ipTracker.delete(ipAddress);
    } else {
      room.ipTracker.set(ipAddress, currentIpCount - 1);
    }
  }

  resetLobbyIdleTimeout(roomId: string): void {
    this.cancelLobbyIdleTimeout(roomId);
    const timeoutId = setTimeout(() => {
      this.destroyRoom(
        roomId,
        'La sala se ha cerrado automáticamente por inactividad.',
      );
    }, GAME_CONSTANTS.LOBBY_IDLE_TIMEOUT_MS);
    this.lobbyIdleTimeouts.set(roomId, timeoutId);
  }

  cancelLobbyIdleTimeout(roomId: string): void {
    const timeoutId = this.lobbyIdleTimeouts.get(roomId);
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.lobbyIdleTimeouts.delete(roomId);
    }
  }

  createRoom(
    quizId: string,
    quizTitle: string,
    quizDescription: string,
    categoryName: string,
    visibility: RoomVisibility,
    gameModeId: GameModeId,
    hostId: string,
    questions: Question[],
    force = false,
    maxPlayers?: number,
  ): string {
    const defaultMaxPlayers = parseInt(
      process.env.MAX_PLAYERS_PER_ROOM || '20',
      10,
    );
    const resolvedMaxPlayers = maxPlayers || defaultMaxPlayers;

    const existingRoomId = this.activeHosts.get(hostId);
    if (existingRoomId) {
      if (!force) {
        throw new RoomAlreadyExistsException(existingRoomId);
      }
      this.destroyRoom(existingRoomId);
    }

    const roomId = this.generateRoomId();

    this.rooms.set(roomId, {
      roomId,
      quizId,
      quizTitle,
      quizDescription,
      categoryName,
      visibility,
      gameModeId,
      hostId,
      players: new Map(),
      bannedDeviceIds: new Set(),
      status: 'LOBBY',
      questions,
      currentQuestionIndex: -1,
      currentEndTime: null,
      maxPlayers: resolvedMaxPlayers,
      ipTracker: new Map<string, number>(),
      isQuizReady: questions.length > 0,
      balanceSnapshot: this.balanceRegistry?.getSnapshot(),
    });

    this.activeHosts.set(hostId, roomId);

    const timeoutId = setTimeout(() => {
      const currentRoom = this.rooms.get(roomId);
      if (currentRoom && !currentRoom.players.has(hostId)) {
        this.destroyRoom(
          roomId,
          'El creador de la sala nunca se conectó. La sala ha caducado.',
        );
      }
    }, GAME_CONSTANTS.HOST_WAIT_TIMEOUT_MS);
    this.roomCreationTimeouts.set(roomId, timeoutId);

    return roomId;
  }

  destroyRoom(
    roomId: string,
    reason = 'La sala ha sido cerrada.',
  ): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    this.activeHosts.delete(room.hostId);
    this.rooms.delete(roomId);

    const timeoutId = this.roomCreationTimeouts.get(roomId);
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.roomCreationTimeouts.delete(roomId);
    }

    this.cancelLobbyIdleTimeout(roomId);
    this.roomDestroyed$.next({ roomId, message: reason });
  }

  getActiveRoomForHost(hostId: string): RoomState | null {
    const roomId = this.activeHosts.get(hostId);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  findRoom(roomId: string): RoomState | undefined {
    return this.rooms.get(roomId);
  }

  getRoom(roomId: string): RoomState {
    const room = this.rooms.get(roomId);
    if (!room) throw new NotFoundException('Sala no encontrada');
    return room;
  }

  getPublicRooms(): PublicRoomDto[] {
    const publicRooms: PublicRoomDto[] = [];
    for (const room of this.rooms.values()) {
      if (room.visibility === 'PUBLIC' && room.status === 'LOBBY') {
        publicRooms.push({
          id: room.roomId,
          quizTitle: room.quizTitle,
          categoryName: room.categoryName,
          gameModeId: room.gameModeId,
          playersCount: room.players.size,
          maxPlayers: room.maxPlayers,
        });
      }
    }
    return publicRooms;
  }

  updateRoomQuiz(roomId: string, questions: Question[]): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.questions = questions;
    room.isQuizReady = true;
    this.quizReady$.next({ roomId });
  }

  updateRoomCategory(
    roomId: string,
    hostId: string,
    categoryName: string,
    questions: Question[],
  ): RoomState | null {
    const room = this.rooms.get(roomId);
    if (!room || room.hostId !== hostId) return null;
    room.categoryName = categoryName;
    room.questions = questions;
    return room;
  }

  addPlayerToRoom(
    roomId: string,
    socketId: string,
    name: string,
    avatarId: string,
    deviceId: string,
    clientIp?: string,
  ): RoomState {
    const room = this.getRoom(roomId);

    if (room.bannedDeviceIds.has(deviceId)) {
      throw new Error('Has sido vetado de esta sala.');
    }

    if (room.players.has(deviceId)) {
      const existing = room.players.get(deviceId)!;
      existing.socketId = socketId;
      existing.name = name;
      existing.avatarId = avatarId;
      existing.connected = true;
      return room;
    }

    if (room.players.size >= room.maxPlayers) {
      throw new Error(
        'La sala está llena (Máximo alcanzado). Por favor, intenta en otra sala o espera a que haya un espacio libre.',
      );
    }

    if (clientIp) {
      const MAX_PER_IP = 3;
      const currentIpCount = room.ipTracker.get(clientIp) || 0;
      if (currentIpCount >= MAX_PER_IP) {
        throw new Error(
          `Se ha alcanzado el límite de jugadores desde tu red (${MAX_PER_IP}).`,
        );
      }
      room.ipTracker.set(clientIp, currentIpCount + 1);
    }

    const isHost = room.hostId === deviceId;

    room.players.set(deviceId, {
      socketId,
      deviceId,
      name,
      avatarId,
      isHost,
      connected: true,
      ipAddress: clientIp,
      score: 0,
      answered: false,
      emotesMuted: false,
      powerStatus: 'AVAILABLE',
      activeEffects: [],
      questionsAnsweredSincePower: 0,
    });

    if (isHost) {
      const timeoutId = this.roomCreationTimeouts.get(roomId);
      if (timeoutId) {
        clearTimeout(timeoutId);
        this.roomCreationTimeouts.delete(roomId);
      }
    }

    if (room.status === 'LOBBY') {
      this.resetLobbyIdleTimeout(roomId);
    }

    return room;
  }

  updatePlayerAvatar(
    roomId: string,
    deviceId: string,
    newAvatarId: string,
  ): RoomState | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const player = room.players.get(deviceId);
    if (!player) return null;

    player.avatarId = newAvatarId;
    return room;
  }

  transferHost(
    roomId: string,
    currentHostId: string,
    targetId: string,
  ): RoomState | null {
    const room = this.rooms.get(roomId);
    if (!room || room.hostId !== currentHostId) return null;

    const currentHost = room.players.get(currentHostId);
    const targetPlayer = room.players.get(targetId);

    if (!currentHost || !targetPlayer) return null;

    currentHost.isHost = false;
    targetPlayer.isHost = true;
    room.hostId = targetId;
    this.activeHosts.delete(currentHostId);
    this.activeHosts.set(targetId, roomId);
    return room;
  }

  kickPlayer(
    roomId: string,
    hostId: string,
    targetId: string,
  ): { room: RoomState; socketIdToKick: string } | null {
    const room = this.rooms.get(roomId);
    if (!room || room.hostId !== hostId) return null;

    const targetPlayer = room.players.get(targetId);
    if (!targetPlayer) return null;

    const socketIdToKick = targetPlayer.socketId;
    this.decrementIpCount(room, targetPlayer.ipAddress);
    room.players.delete(targetId);
    return { room, socketIdToKick };
  }

  banPlayer(
    roomId: string,
    hostId: string,
    targetId: string,
  ): { room: RoomState; socketIdToBan: string } | null {
    const room = this.rooms.get(roomId);
    if (!room || room.hostId !== hostId) return null;

    const targetPlayer = room.players.get(targetId);
    if (!targetPlayer) return null;

    const socketIdToBan = targetPlayer.socketId;
    this.decrementIpCount(room, targetPlayer.ipAddress);
    room.players.delete(targetId);
    room.bannedDeviceIds.add(targetId);
    return { room, socketIdToBan };
  }

  toggleEmotesMuted(
    roomId: string,
    hostId: string,
    targetId: string,
  ): RoomState | null {
    const room = this.rooms.get(roomId);
    if (!room || room.hostId !== hostId) return null;

    const targetPlayer = room.players.get(targetId);
    if (!targetPlayer) return null;

    targetPlayer.emotesMuted = !targetPlayer.emotesMuted;
    return room;
  }

  handleDisconnect(socketId: string): { room: RoomState; player: Player } | null {
    for (const room of this.rooms.values()) {
      for (const player of room.players.values()) {
        if (player.socketId === socketId) {
          player.connected = false;
          return { room, player };
        }
      }
    }
    return null;
  }

  removePlayerDefinitively(
    roomId: string,
    deviceId: string,
    forceLeave = false,
  ): { room: RoomState; destroyed: boolean } | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const player = room.players.get(deviceId);
    if (!player) return null;

    if (!forceLeave) {
      if (player.connected) return null;
      if (room.status === 'FINISHED' && !player.isHost) return null;
    }

    this.decrementIpCount(room, player.ipAddress);

    room.players.delete(deviceId);

    let destroyed = false;
    if (room.players.size === 0 || player.isHost) {
      this.destroyRoom(roomId);
      destroyed = true;
    }

    return { room, destroyed };
  }
}
