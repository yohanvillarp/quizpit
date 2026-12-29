import type { Server } from 'socket.io';
import type { GameService } from '@/game/application/services/game.service';
import { MatchLoopScheduler } from './match-loop.scheduler';

describe('MatchLoopScheduler', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('cancels preparing timer when clearRoomTimer is called', () => {
    const gameService = {
      startQuestion: jest.fn(),
    } as unknown as GameService;
    const server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as unknown as Server;

    const scheduler = new MatchLoopScheduler(gameService);
    scheduler.runGameLoop(server, 'ROOM01');
    scheduler.clearRoomTimer('ROOM01');

    jest.advanceTimersByTime(5000);
    expect(gameService.startQuestion).not.toHaveBeenCalled();
  });

  it('clears all pending timers on module destroy', () => {
    const gameService = {
      startQuestion: jest.fn(),
    } as unknown as GameService;
    const server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as unknown as Server;

    const scheduler = new MatchLoopScheduler(gameService);
    scheduler.runGameLoop(server, 'ROOM01');
    scheduler.onModuleDestroy();

    jest.advanceTimersByTime(10000);
    expect(gameService.startQuestion).not.toHaveBeenCalled();
  });
});
