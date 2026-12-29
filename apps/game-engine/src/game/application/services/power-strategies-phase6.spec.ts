import { BadRequestException } from '@nestjs/common';
import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import { PowerService } from './power.service';
import type { Player, RoomState } from '@/game/domain/models/room-state.model';
import { ScoringEngine } from '@/game/domain/services/ScoringEngine';

function createPlayer(overrides: Partial<Player>): Player {
  return {
    socketId: 'sock-default',
    deviceId: 'dev-default',
    name: 'Player',
    avatarId: 'fox',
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

function createRoom(players: Player[]): RoomState {
  return {
    roomId: 'ROOM99',
    quizId: 'quiz-1',
    quizTitle: 'Trivia',
    categoryName: 'General',
    visibility: 'PUBLIC',
    gameModeId: 'POWER_MODE',
    hostId: players[0]?.deviceId || 'host',
    players: new Map(players.map((p) => [p.deviceId, p])),
    bannedDeviceIds: new Set(),
    status: 'QUESTION',
    questions: [
      {
        id: 'q1',
        text: 'Question?',
        timeLimit: 20,
        maxPoints: 1000,
        options: [
          { id: 'o1', text: 'Right', isCorrect: true },
          { id: 'o2', text: 'Wrong 1', isCorrect: false },
          { id: 'o3', text: 'Wrong 2', isCorrect: false },
        ],
      },
    ],
    currentQuestionIndex: 0,
    currentEndTime: Date.now() + 20000,
    maxPlayers: 10,
    ipTracker: new Map(),
    isQuizReady: true,
  };
}

describe('PowerService Phase 6 fixes', () => {
  let service: PowerService;

  beforeEach(() => {
    service = new PowerService();
  });

  it('applies Dragon scorched_earth penalty to non-dragon rivals on wrong answer', () => {
    const dragon = createPlayer({
      deviceId: 'p-dragon',
      socketId: 's-dragon',
      name: 'Draco',
      avatarId: 'dragon',
    });
    const rival = createPlayer({
      deviceId: 'p-rival',
      socketId: 's-rival',
      name: 'Rival',
      avatarId: 'owl',
    });
    const room = createRoom([dragon, rival]);

    const res = service.activatePower(room, {
      roomId: room.roomId,
      sourceId: dragon.deviceId,
    });
    expect(res.success).toBe(true);
    expect(res.unicastEvents?.[0]?.event).toBe(
      WS_SERVER_EVENTS.POWER_SCORCHED_EARTH,
    );

    const mod = service.calculatePointsModifier(
      room,
      rival,
      0,
      5000,
      false,
      1000,
    );
    expect(mod.powerPoints).toBe(-500);
    expect(mod.message).toContain('Dragón');
  });

  it('preserves Chameleon copied points modifier through the round after phase 2', () => {
    const cham = createPlayer({
      deviceId: 'p-cham',
      socketId: 's-cham',
      name: 'Cham',
      avatarId: 'chameleon',
    });
    const duck = createPlayer({
      deviceId: 'p-duck',
      socketId: 's-duck',
      name: 'Duck',
      avatarId: 'duck',
    });
    const room = createRoom([cham, duck]);

    // Phase 1: clone duck
    service.activatePower(room, {
      roomId: room.roomId,
      sourceId: cham.deviceId,
      targetId: duck.deviceId,
    });
    expect(cham.powerStatus).toBe('AVAILABLE');
    expect(cham.copiedAvatarId).toBe('duck');

    // Phase 2: activate cloned duck power
    service.activatePower(room, {
      roomId: room.roomId,
      sourceId: cham.deviceId,
    });
    expect(cham.powerStatus).toBe('USED');

    const mod = service.calculatePointsModifier(
      room,
      cham,
      800,
      2000,
      true,
      1000,
    );
    expect(mod.powerPoints).toBe(200);
  });

  it('does not consume powerStatus when strategy activation fails', () => {
    const fox = createPlayer({
      deviceId: 'p-fox',
      avatarId: 'fox',
    });
    const room = createRoom([fox]);

    expect(() =>
      service.activatePower(room, {
        roomId: room.roomId,
        sourceId: fox.deviceId,
      }),
    ).toThrow(BadRequestException);
    expect(fox.powerStatus).toBe('AVAILABLE');
  });

  it('supports Fox steal when target deviceId contains underscores', () => {
    const fox = createPlayer({
      deviceId: 'fox_user_1',
      avatarId: 'fox',
      name: 'Fox',
      activeEffects: ['thief_active_on_target_user_2'],
    });
    const target = createPlayer({
      deviceId: 'target_user_2',
      avatarId: 'owl',
      name: 'Target',
      score: 800,
      lastRoundScore: 800,
    });
    const room = createRoom([fox, target]);

    const mod = service.calculatePointsModifier(
      room,
      fox,
      600,
      2000,
      true,
      1000,
    );
    expect(mod.powerPoints).toBe(400);
    expect(target.score).toBe(400);
  });

  it('supports seeded duck and medusa avatar strategies', () => {
    const duck = createPlayer({
      deviceId: 'p-duck',
      socketId: 's-duck',
      avatarId: 'duck',
    });
    const medusa = createPlayer({
      deviceId: 'p-medusa',
      socketId: 's-medusa',
      avatarId: 'medusa',
    });
    const room = createRoom([duck, medusa]);

    expect(
      service.activatePower(room, {
        roomId: room.roomId,
        sourceId: duck.deviceId,
      }).success,
    ).toBe(true);

    const medusaRes = service.activatePower(room, {
      roomId: room.roomId,
      sourceId: medusa.deviceId,
    });
    expect(medusaRes.success).toBe(true);
    expect(medusaRes.unicastEvents?.[0]?.event).toBe(
      WS_SERVER_EVENTS.POWER_BLINDNESS,
    );
  });

  it('guards ScoringEngine against non-positive timeLimitMs', () => {
    expect(ScoringEngine.calculateSpeedPoints(true, 0, 0, 1000)).toBe(0);
    expect(ScoringEngine.calculateSpeedPoints(true, -100, 0, 1000)).toBe(0);
  });
});
