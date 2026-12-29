import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { Player, RoomState } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class MedusaPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'medusa';

  activate(room: RoomState, sourcePlayer: Player): PowerResult {
    const unicastEvents: NonNullable<PowerResult['unicastEvents']> = [];
    const durationMs =
      room.balanceSnapshot?.powers?.medusa?.params?.durationMs ?? 4000;
    sourcePlayer.activeEffects.push('medusa_abyss_active');

    for (const [id, player] of room.players.entries()) {
      if (id !== sourcePlayer.deviceId && player.socketId) {
        player.activeEffects.push('medusa_biolum_blind');
        unicastEvents.push({
          socketId: player.socketId,
          event: WS_SERVER_EVENTS.POWER_BLINDNESS,
          data: { durationMs, by: sourcePlayer.name },
        });
      }
    }

    return {
      success: true,
      message: 'Destello Abisal de Medusa activado.',
      broadcastEvents: [],
      unicastEvents,
    };
  }

  calculatePointsModifier(
    room: RoomState,
    player: Player,
    _basePoints: number,
    _timeTakenMs: number,
    isCorrect: boolean,
    maxPoints: number,
  ): { powerPoints: number; message?: string } {
    if (player.activeEffects.includes('medusa_abyss_active') && isCorrect) {
      const bonusRatio =
        room.balanceSnapshot?.powers?.medusa?.params?.bonusRatio ?? 0.2;
      return {
        powerPoints: Math.floor(maxPoints * bonusRatio),
        message: `Destello Abisal (+${Math.round(bonusRatio * 100)}%)`,
      };
    }
    return { powerPoints: 0 };
  }
}
