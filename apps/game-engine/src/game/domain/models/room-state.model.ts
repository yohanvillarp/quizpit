import type {
  BalanceSnapshotDto,
  GameModeId,
  GameStatus,
  PowerStatus,
  PublicRoomDto,
  RoomVisibility,
} from '@quizpit/contracts';

export type { GameStatus, PublicRoomDto, RoomVisibility };

export interface Player {
  socketId: string;
  deviceId: string;
  name: string;
  avatarId: string;
  isHost: boolean;
  connected: boolean;
  ipAddress?: string;
  score: number;
  answered: boolean;
  emotesMuted: boolean;
  powerStatus: PowerStatus;
  copiedAvatarId?: string;
  activeEffects: string[];
  lastRoundScore?: number;
  lastRoundIsCorrect?: boolean;
  lastRoundPowerPoints?: number;
  lastRoundPowerMessage?: string;
  questionsAnsweredSincePower: number;
}

export interface Option {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface Question {
  id: string;
  text: string;
  timeLimit: number;
  maxPoints?: number;
  options: Option[];
}

export interface RoomState {
  roomId: string;
  quizId: string;
  quizTitle: string;
  quizDescription?: string;
  categoryName: string;
  visibility: RoomVisibility;
  gameModeId: GameModeId;
  hostId: string;
  players: Map<string, Player>;
  bannedDeviceIds: Set<string>;
  status: GameStatus;
  questions: Question[];
  currentQuestionIndex: number;
  currentEndTime: number | null;
  maxPlayers: number;
  ipTracker: Map<string, number>;
  isQuizReady: boolean;
  balanceSnapshot?: BalanceSnapshotDto;
}

export class RoomAlreadyExistsException extends Error {
  constructor(public previousRoomId: string) {
    super('Ya tienes una sala activa.');
    this.name = 'RoomAlreadyExistsException';
  }
}
