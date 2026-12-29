import type { PowerType } from './game-status';
import type { PowerBalanceParams } from './balance';

export interface ApiCoreOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface ApiCoreQuestion {
  id: string;
  text: string;
  timeLimit?: number;
  maxPoints?: number;
  options: ApiCoreOption[];
}

export interface ApiCoreQuiz {
  id: string;
  title: string;
  description?: string;
  categoryId: string;
  category?: { name: string };
  questions: ApiCoreQuestion[];
}

export interface ClientOption {
  id: string;
  text: string;
}

export interface ClientQuestion {
  id: string;
  text: string;
  timeLimit: number;
  options: ClientOption[];
}

export interface CategoryDto {
  id: string;
  name: string;
  description?: string | null;
}

export interface AvatarDto {
  id: string;
  name: string;
  phrase: string;
  powerName: string;
  powerDescription: string;
  effectType: string;
  powerType: PowerType | string;
  isMythic: boolean;
  isUnlocked: boolean;
  superPowerId?: string | null;
  isEnabled?: boolean;
  riveUrl?: string | null;
  thumbnailUrl?: string | null;
  powerEnabled?: boolean;
  rechargeRounds?: number;
  powerParams?: PowerBalanceParams;
  balanceVersion?: number;
}
