import type {
  Player,
  RoomState,
} from '@/game/domain/models/room-state.model';
import {
  sanitizePlayer,
  sanitizeRoomState,
} from './room-payload.mapper';

describe('room-payload.mapper', () => {
  const samplePlayer: Player = {
    socketId: 'sock-1',
    deviceId: 'dev-1',
    name: 'Alice',
    avatarId: 'fox',
    isHost: true,
    connected: true,
    ipAddress: '192.168.1.50',
    score: 100,
    answered: false,
    emotesMuted: false,
    powerStatus: 'AVAILABLE',
    activeEffects: [],
    questionsAnsweredSincePower: 0,
  };

  it('strips ipAddress from player payloads', () => {
    const safe = sanitizePlayer(samplePlayer);
    expect(safe.deviceId).toBe('dev-1');
    expect('ipAddress' in safe).toBe(false);
  });

  it('strips questions, ipTracker, bannedDeviceIds, and player ipAddress from room state', () => {
    const room: RoomState = {
      roomId: 'ROOM01',
      quizId: 'quiz-1',
      quizTitle: 'Trivia',
      categoryName: 'General',
      visibility: 'PUBLIC',
      gameModeId: 'NORMAL',
      hostId: 'dev-1',
      players: new Map([['dev-1', samplePlayer]]),
      bannedDeviceIds: new Set(['banned-1']),
      status: 'LOBBY',
      questions: [
        {
          id: 'q1',
          text: '2+2?',
          timeLimit: 20,
          options: [
            { id: 'o1', text: '4', isCorrect: true },
            { id: 'o2', text: '5', isCorrect: false },
          ],
        },
      ],
      currentQuestionIndex: 0,
      currentEndTime: null,
      maxPlayers: 10,
      ipTracker: new Map([['192.168.1.50', 1]]),
      isQuizReady: true,
    };

    const safeRoom = sanitizeRoomState(room);
    expect(safeRoom.roomId).toBe('ROOM01');
    expect(safeRoom.totalQuestions).toBe(1);
    expect(safeRoom.players).toHaveLength(1);
    expect('ipAddress' in safeRoom.players[0]).toBe(false);
    expect('questions' in safeRoom).toBe(false);
    expect('ipTracker' in safeRoom).toBe(false);
    expect('bannedDeviceIds' in safeRoom).toBe(false);
  });
});
