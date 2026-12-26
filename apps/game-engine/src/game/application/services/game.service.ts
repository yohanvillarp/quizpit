import { Injectable } from '@nestjs/common';
import type { GameModeId } from '@/game/domain/models/game-mode';
import type {
  Player,
  PublicRoomDto,
  Question,
  RoomState,
  RoomVisibility,
} from '@/game/domain/models/room-state.model';
import { RoomManagerService } from './room-manager.service';
import { MatchFlowService } from './match-flow.service';

export {
  RoomAlreadyExistsException,
  type GameStatus,
  type Option,
  type Player,
  type PublicRoomDto,
  type Question,
  type RoomState,
} from '@/game/domain/models/room-state.model';

@Injectable()
export class GameService {
  constructor(
    private readonly roomManager: RoomManagerService,
    private readonly matchFlow: MatchFlowService,
  ) {}

  get roomDestroyed$() {
    return this.roomManager.roomDestroyed$;
  }

  get quizReady$() {
    return this.roomManager.quizReady$;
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
    return this.roomManager.createRoom(
      quizId,
      quizTitle,
      quizDescription,
      categoryName,
      visibility,
      gameModeId,
      hostId,
      questions,
      force,
      maxPlayers,
    );
  }

  destroyRoom(roomId: string, reason?: string): void {
    this.roomManager.destroyRoom(roomId, reason);
  }

  getActiveRoomForHost(hostId: string): RoomState | null {
    return this.roomManager.getActiveRoomForHost(hostId);
  }

  updateRoomQuiz(roomId: string, questions: Question[]): void {
    this.roomManager.updateRoomQuiz(roomId, questions);
  }

  getPublicRooms(): PublicRoomDto[] {
    return this.roomManager.getPublicRooms();
  }

  getRoom(roomId: string): RoomState {
    return this.roomManager.getRoom(roomId);
  }

  addPlayerToRoom(
    roomId: string,
    socketId: string,
    name: string,
    avatarId: string,
    deviceId: string,
    clientIp?: string,
  ): RoomState {
    return this.roomManager.addPlayerToRoom(
      roomId,
      socketId,
      name,
      avatarId,
      deviceId,
      clientIp,
    );
  }

  updatePlayerAvatar(
    roomId: string,
    deviceId: string,
    newAvatarId: string,
  ): RoomState | null {
    return this.roomManager.updatePlayerAvatar(roomId, deviceId, newAvatarId);
  }

  transferHost(
    roomId: string,
    currentHostId: string,
    targetId: string,
  ): RoomState | null {
    return this.roomManager.transferHost(roomId, currentHostId, targetId);
  }

  kickPlayer(
    roomId: string,
    hostId: string,
    targetId: string,
  ): { room: RoomState; socketIdToKick: string } | null {
    return this.roomManager.kickPlayer(roomId, hostId, targetId);
  }

  banPlayer(
    roomId: string,
    hostId: string,
    targetId: string,
  ): { room: RoomState; socketIdToBan: string } | null {
    return this.roomManager.banPlayer(roomId, hostId, targetId);
  }

  toggleEmotesMuted(
    roomId: string,
    hostId: string,
    targetId: string,
  ): RoomState | null {
    return this.roomManager.toggleEmotesMuted(roomId, hostId, targetId);
  }

  handleDisconnect(socketId: string) {
    return this.roomManager.handleDisconnect(socketId);
  }

  removePlayerDefinitively(
    roomId: string,
    deviceId: string,
    forceLeave = false,
  ) {
    return this.roomManager.removePlayerDefinitively(
      roomId,
      deviceId,
      forceLeave,
    );
  }

  startGame(roomId: string, hostId: string): RoomState | null {
    return this.matchFlow.startGame(roomId, hostId);
  }

  startQuestion(roomId: string): RoomState | null {
    return this.matchFlow.startQuestion(roomId);
  }

  showRanking(
    roomId: string,
  ): { room: RoomState; rechargedPlayers: Player[] } | null {
    return this.matchFlow.showRanking(roomId);
  }

  nextQuestion(roomId: string): RoomState | null {
    return this.matchFlow.nextQuestion(roomId);
  }

  submitAnswer(roomId: string, deviceId: string, answerId: string) {
    return this.matchFlow.submitAnswer(roomId, deviceId, answerId);
  }

  allPlayersAnswered(roomId: string): boolean {
    return this.matchFlow.allPlayersAnswered(roomId);
  }

  resetRoomToLobby(roomId: string, hostId: string): RoomState | null {
    return this.matchFlow.resetRoomToLobby(roomId, hostId);
  }

  updateRoomCategory(
    roomId: string,
    hostId: string,
    categoryName: string,
    questions: Question[],
  ): RoomState | null {
    return this.roomManager.updateRoomCategory(
      roomId,
      hostId,
      categoryName,
      questions,
    );
  }
}
