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
    room: RoomState,
    player: Player,
    basePoints: number,
    _timeTakenMs: number,
    isCorrect: boolean,
  ): { powerPoints: number; message?: string } {
    if (player.activeEffects.includes('duck_flow_active') && isCorrect) {
      const bonusRatio =
        room.balanceSnapshot?.powers?.duck?.params?.bonusRatio ?? 0.25;
      return {
        powerPoints: Math.floor(basePoints * bonusRatio),
        message: `Flujo del Pato (+${Math.round(bonusRatio * 100)}%)`,
      };
    }
    return { powerPoints: 0 };
  }
}
