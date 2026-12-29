import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type {
  PowerResult,
  PowerActivationPayload,
} from '@/game/application/services/power.service';

export class GalloPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'gallo';

  activate(
    room: RoomState,
    sourcePlayer: Player,
    _targetPlayer?: Player,
    payload?: PowerActivationPayload,
  ): PowerResult {
    const result: PowerResult = {
      success: true,
      broadcastEvents: [],
      unicastEvents: [],
    };

    let someoneWasSilenced = false;

    for (const p of room.players.values()) {
      if (p.activeEffects.some((e) => e.startsWith('silenced_by_gallo'))) {
        someoneWasSilenced = true;
        break;
      }
    }

    if (someoneWasSilenced) {
      for (const p of room.players.values()) {
        if (p.activeEffects.some((e) => e.startsWith('silenced_by_gallo'))) {
          p.activeEffects = p.activeEffects.filter(
            (e) => !e.startsWith('silenced_by_gallo'),
          );
          result.unicastEvents!.push({
            socketId: p.socketId,
            event: WS_SERVER_EVENTS.POWER_RESTORED,
            data: { by: sourcePlayer.name },
          });
        }
      }
    } else {
      for (const [id, p] of room.players.entries()) {
        if (id !== payload?.sourceId && p.avatarId !== 'gallo') {
          p.activeEffects = p.activeEffects.filter((e) =>
            e.startsWith('silenced_by_gallo'),
          );

          if (p.answered && p.lastRoundPowerPoints) {
            p.score -= p.lastRoundPowerPoints;
            p.lastRoundPowerPoints = 0;
            p.lastRoundPowerMessage = undefined;
          }

          const silenceRounds =
            room.balanceSnapshot?.powers?.gallo?.params?.silenceRounds ?? 2;
          p.activeEffects.push(`silenced_by_gallo_${silenceRounds}`);
          result.unicastEvents!.push({
            socketId: p.socketId,
            event: WS_SERVER_EVENTS.POWER_SILENCED,
            data: { by: sourcePlayer.name },
          });
        }
      }
      sourcePlayer.activeEffects.push('gallo_silenced_others');
    }

    return result;
  }
}
