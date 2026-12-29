import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type {
  PowerResult,
  PowerActivationPayload,
} from '@/game/application/services/power.service';

export class DragonPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'dragon';

  activate(
    room: RoomState,
    sourcePlayer: Player,
    _targetPlayer?: Player,
    _payload?: PowerActivationPayload,
  ): PowerResult {
    const currentQ = room.questions[room.currentQuestionIndex];
    const unicastEvents: NonNullable<PowerResult['unicastEvents']> = [];

    if (currentQ) {
      const incorrectOptions = currentQ.options.filter((o) => !o.isCorrect);

      for (const [id, p] of room.players.entries()) {
        if (id !== sourcePlayer.deviceId) {
          p.activeEffects.push('scorched_earth_active');

          if (incorrectOptions.length > 0 && p.socketId) {
            const burnedOption =
              incorrectOptions[
                Math.floor(Math.random() * incorrectOptions.length)
              ];
            unicastEvents.push({
              socketId: p.socketId,
              event: WS_SERVER_EVENTS.POWER_SCORCHED_EARTH,
              data: { burnedOptionId: burnedOption.id, by: sourcePlayer.name },
            });
          }
        }
      }
    }

    return {
      success: true,
      message: '¡Tierra Calcinada activada!',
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
  ) {
    if (player.activeEffects.includes('scorched_earth_active') && !isCorrect) {
      const penaltyRatio =
        room.balanceSnapshot?.powers?.dragon?.params?.penaltyRatio ?? 0.5;
      return {
        powerPoints: -Math.floor(maxPoints * penaltyRatio),
        message: 'Quemado por el Dragón',
      };
    }
    return { powerPoints: 0 };
  }
}
