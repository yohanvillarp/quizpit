import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type { PowerResult } from '@/game/application/services/power.service';

export class OwlPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'owl';

  activate(room: RoomState, sourcePlayer: Player): PowerResult {
    const result: PowerResult = {
      success: true,
      broadcastEvents: [],
      unicastEvents: [],
    };

    const currentQ = room.questions[room.currentQuestionIndex];
    if (currentQ) {
      const removedCount =
        room.balanceSnapshot?.powers?.owl?.params?.removedCount ?? 2;
      const incorrectOptions = currentQ.options.filter((o) => !o.isCorrect);
      const shuffled = [...incorrectOptions].sort(() => 0.5 - Math.random());
      const removedOptionIds = shuffled
        .slice(0, removedCount)
        .map((o) => o.id);

      result.unicastEvents!.push({
        socketId: sourcePlayer.socketId,
        event: WS_SERVER_EVENTS.POWER_FIFTY_FIFTY,
        data: { removedOptionIds },
      });
    }

    return result;
  }
}
