import { BadRequestException } from '@nestjs/common';
import { PowerService } from './power.service';
import { BalanceRegistryService } from './balance-registry.service';
import type { Player, RoomState } from '@/game/domain/models/room-state.model';

function makePlayer(overrides: Partial<Player>): Player {
  return {
    socketId: 's-1',
    deviceId: 'd-1',
    name: 'Player',
    avatarId: 'duck',
    isHost: false,
    connected: true,
    score: 0,
    answered: false,
    emotesMuted: false,
    powerStatus: 'AVAILABLE',
    activeEffects: [],
    questionsAnsweredSincePower: 0,
    ...overrides,
  };
}

describe('LiveOps BalanceRegistry & Parametric Powers', () => {
  it('blocks power activation when kill-switch sets isEnabled=false in room balanceSnapshot', () => {
    const registry = new BalanceRegistryService();
    const snapshot = registry.getSnapshot();
    snapshot.powers.duck.isEnabled = false;

    const duck = makePlayer({ deviceId: 'p1', avatarId: 'duck' });
    const room: RoomState = {
      roomId: 'BAL01',
      quizId: 'q1',
      quizTitle: 'Balance Test',
      categoryName: 'General',
      visibility: 'PUBLIC',
      gameModeId: 'POWER_MODE',
      hostId: 'p1',
      players: new Map([['p1', duck]]),
      bannedDeviceIds: new Set(),
      status: 'QUESTION',
      questions: [
        {
          id: 'q1',
          text: 'Q?',
          timeLimit: 20,
          options: [
            { id: 'o1', text: 'Yes', isCorrect: true },
            { id: 'o2', text: 'No', isCorrect: false },
          ],
        },
      ],
      currentQuestionIndex: 0,
      currentEndTime: Date.now() + 20000,
      maxPlayers: 10,
      ipTracker: new Map(),
      isQuizReady: true,
      balanceSnapshot: snapshot,
    };

    const powerService = new PowerService();
    expect(() =>
      powerService.activatePower(room, { roomId: 'BAL01', sourceId: 'p1' }),
    ).toThrow(BadRequestException);
  });

  it('applies custom bonusRatio from room balanceSnapshot for Duck power', () => {
    const registry = new BalanceRegistryService();
    const snapshot = registry.getSnapshot();
    snapshot.powers.duck.params = { bonusRatio: 0.4 };

    const duck = makePlayer({ deviceId: 'p1', avatarId: 'duck' });
    const room: RoomState = {
      roomId: 'BAL02',
      quizId: 'q1',
      quizTitle: 'Balance Test',
      categoryName: 'General',
      visibility: 'PUBLIC',
      gameModeId: 'POWER_MODE',
      hostId: 'p1',
      players: new Map([['p1', duck]]),
      bannedDeviceIds: new Set(),
      status: 'QUESTION',
      questions: [
        {
          id: 'q1',
          text: 'Q?',
          timeLimit: 20,
          options: [
            { id: 'o1', text: 'Yes', isCorrect: true },
            { id: 'o2', text: 'No', isCorrect: false },
          ],
        },
      ],
      currentQuestionIndex: 0,
      currentEndTime: Date.now() + 20000,
      maxPlayers: 10,
      ipTracker: new Map(),
      isQuizReady: true,
      balanceSnapshot: snapshot,
    };

    const powerService = new PowerService();
    powerService.activatePower(room, { roomId: 'BAL02', sourceId: 'p1' });
    const mod = powerService.calculatePointsModifier(
      room,
      duck,
      1000,
      1500,
      true,
      1000,
    );
    expect(mod.powerPoints).toBe(400);
    expect(mod.message).toContain('+40%');
  });
});
