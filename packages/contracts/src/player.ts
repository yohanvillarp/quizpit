import type { GameModeId } from './game-mode';
import type { PowerStatus } from './game-status';

export interface PlayerDto {
  socketId: string;
  deviceId: string;
  name: string;
  avatarId: string;
  isHost: boolean;
  connected: boolean;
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
}

export interface PublicRoomDto {
  id: string;
  quizTitle: string;
  categoryName: string;
  gameModeId: GameModeId;
  playersCount: number;
  maxPlayers: number;
}
