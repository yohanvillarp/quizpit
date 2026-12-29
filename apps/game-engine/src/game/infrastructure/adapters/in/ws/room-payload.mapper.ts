import type { Player, RoomState } from '@/game/domain/models/room-state.model';

export type SafePlayerPayload = Omit<Player, 'ipAddress'>;

export interface SafeRoomStatePayload {
  roomId: string;
  quizId: string;
  quizTitle: string;
  quizDescription?: string;
  categoryName: string;
  visibility: RoomState['visibility'];
  gameModeId: RoomState['gameModeId'];
  hostId: string;
  status: RoomState['status'];
  currentQuestionIndex: number;
  currentEndTime: number | null;
  maxPlayers: number;
  isQuizReady: boolean;
  totalQuestions: number;
  players: SafePlayerPayload[];
}

export function sanitizePlayer(player: Player): SafePlayerPayload {
  const { ipAddress: _ipAddress, ...safePlayer } = player;
  return safePlayer;
}

export function sanitizePlayers(
  players: Iterable<Player>,
): SafePlayerPayload[] {
  return Array.from(players, sanitizePlayer);
}

export function sanitizeRoomState(room: RoomState): SafeRoomStatePayload {
  return {
    roomId: room.roomId,
    quizId: room.quizId,
    quizTitle: room.quizTitle,
    quizDescription: room.quizDescription,
    categoryName: room.categoryName,
    visibility: room.visibility,
    gameModeId: room.gameModeId,
    hostId: room.hostId,
    status: room.status,
    currentQuestionIndex: room.currentQuestionIndex,
    currentEndTime: room.currentEndTime,
    maxPlayers: room.maxPlayers,
    isQuizReady: room.isQuizReady,
    totalQuestions: room.questions.length,
    players: sanitizePlayers(room.players.values()),
  };
}
