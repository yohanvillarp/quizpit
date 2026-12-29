import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { Player, RoomState } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class DuckPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'duck';

  activate(_room: RoomState, sourcePlayer: Player): PowerResult {
    sourcePlayer.activeEffects.push('duck_flow_active');
    return {
      success: true,
      message: 'Flujo del Pato activado (+25% si aciertas).',
      broadcastEvents: [],
      unicastEvents: [],
    };
  }

  calculatePointsModifier(
    _room: RoomState,
    player: Player,
    basePoints: number,
    _timeTakenMs: number,
    isCorrect: boolean,
  ): { powerPoints: number; message?: string } {
    if (player.activeEffects.includes('duck_flow_active') && isCorrect) {
      return {
        powerPoints: Math.floor(basePoints * 0.25),
        message: 'Flujo del Pato (+25%)',
      };
    }
    return { powerPoints: 0 };
  }
}
