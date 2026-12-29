import type { PowerType } from './game-status';

export interface PowerBalanceParams {
  stealRatio?: number;
  removedCount?: number;
  bonusRatio?: number;
  bonusPoints?: number;
  speedThresholdMs?: number;
  shareVisual?: boolean;
  silenceRounds?: number;
  penaltyRatio?: number;
  burnedOptions?: number;
  durationMs?: number;
  shuffleOptions?: boolean;
  canCloneMythic?: boolean;
}

export interface PowerBalanceConfigDto {
  avatarId: string;
  powerId: string;
  powerName: string;
  effectType: string;
  powerType: PowerType | string;
  isEnabled: boolean;
  rechargeRounds: number;
  params: PowerBalanceParams;
  version: number;
}

export interface BalanceSnapshotDto {
  version: number;
  fetchedAt: number;
  powers: Record<string, PowerBalanceConfigDto>;
}

export const DEFAULT_POWER_RECHARGE_ROUNDS = 5;

export const DEFAULT_POWER_PARAMS: Record<string, PowerBalanceParams> = {
  fox: { stealRatio: 0.5 },
  owl: { removedCount: 2 },
  bear: { bonusRatio: 0.5 },
  cat: { bonusPoints: 250 },
  rabbit: { speedThresholdMs: 5000, bonusPoints: 300 },
  dog: { shareVisual: true },
  gallo: { silenceRounds: 2 },
  dragon: { penaltyRatio: 0.5, burnedOptions: 1 },
  bat: { durationMs: 6000 },
  peacock: { shuffleOptions: true },
  duck: { bonusRatio: 0.25 },
  medusa: { durationMs: 4000, bonusRatio: 0.2 },
  chameleon: { canCloneMythic: true },
};
