import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class BatPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'bat';

  activate(room: RoomState, sourcePlayer: Player): PowerResult {
    const unicastEvents: NonNullable<PowerResult['unicastEvents']> = [];
    const durationMs =
      room.balanceSnapshot?.powers?.bat?.params?.durationMs ?? 6000;

    for (const [id, p] of room.players.entries()) {
      if (id !== sourcePlayer.deviceId) {
        p.activeEffects.push('bat_blindness_active');

        unicastEvents.push({
          socketId: p.socketId,
          event: WS_SERVER_EVENTS.POWER_BLINDNESS,
          data: { durationMs, by: sourcePlayer.name },
        });
      }
    }

    return {
      success: true,
      message: '¡Ecolocalización activada!',
      unicastEvents,
    };
  }
}
