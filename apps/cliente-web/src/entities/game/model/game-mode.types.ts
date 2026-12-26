import {
  GAME_MODES as BASE_GAME_MODES,
  type GameModeConfig as BaseGameModeConfig,
  type GameModeId,
} from '@quizpit/contracts';

export type { GameModeId };

export interface GameModeConfig extends BaseGameModeConfig {
  description: string;
}

export const GAME_MODES: Record<GameModeId, GameModeConfig> = {
  NORMAL: {
    ...BASE_GAME_MODES.NORMAL,
    description: 'El clásico modo de QuizPit. Responde rápido para ganar puntos.',
  },
  POWER_MODE: {
    ...BASE_GAME_MODES.POWER_MODE,
    description:
      'Usa la habilidad única de tu animal para ganar ventaja o molestar a tus rivales.',
  },
};
