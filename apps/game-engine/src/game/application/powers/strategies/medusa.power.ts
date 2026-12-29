import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { Player, RoomState } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class MedusaPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'medusa';

  activate(room: RoomState, sourcePlayer: Player): PowerResult {
    const unicastEvents: NonNullable<PowerResult['unicastEvents']> = [];
    sourcePlayer.activeEffects.push('medusa_abyss_active');

    for (const [id, player] of room.players.entries()) {
      if (id !== sourcePlayer.deviceId && player.socketId) {
        player.activeEffects.push('medusa_biolum_blind');
        unicastEvents.push({
          socketId: player.socketId,
          event: WS_SERVER_EVENTS.POWER_BLINDNESS,
          data: { durationMs: 4000, by: sourcePlayer.name },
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
    _room: RoomState,
    player: Player,
    _basePoints: number,
    _timeTakenMs: number,
    isCorrect: boolean,
    maxPoints: number,
  ): { powerPoints: number; message?: string } {
    if (player.activeEffects.includes('medusa_abyss_active') && isCorrect) {
      return {
        powerPoints: Math.floor(maxPoints * 0.2),
        message: 'Destello Abisal (+20%)',
      };
    }
    return { powerPoints: 0 };
  }
}
