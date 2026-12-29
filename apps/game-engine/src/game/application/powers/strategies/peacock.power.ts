import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class PeacockPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'peacock';

  activate(room: RoomState, sourcePlayer: Player): PowerResult {
    const unicastEvents: NonNullable<PowerResult['unicastEvents']> = [];

    for (const [id, p] of room.players.entries()) {
      if (id !== sourcePlayer.deviceId) {
        p.activeEffects.push('peacock_illusion_active');

        unicastEvents.push({
          socketId: p.socketId,
          event: WS_SERVER_EVENTS.POWER_ILLUSION_SHUFFLE,
          data: { by: sourcePlayer.name },
        });
      }
    }

    return {
      success: true,
      message: '¡Ilusión activada!',
      unicastEvents,
    };
  }
}
