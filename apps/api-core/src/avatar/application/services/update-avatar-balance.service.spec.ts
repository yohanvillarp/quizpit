import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UpdateAvatarBalanceService } from './update-avatar-balance.service';
import type { IAvatarRepository } from '@/avatar/domain/ports/out/avatar.repository';
import { AvatarModel } from '@/avatar/domain/models/avatar.model';

describe('UpdateAvatarBalanceService', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('rejects out-of-range power parameters', async () => {
    const repo: IAvatarRepository = {
      findAll: jest.fn(),
      updateBalance: jest.fn(),
      getBalanceSnapshot: jest.fn(),
    };
    const service = new UpdateAvatarBalanceService(repo);

    await expect(
      service.execute('dragon', { powerParams: { penaltyRatio: 5 } }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.updateBalance).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when avatar does not exist', async () => {
    const repo: IAvatarRepository = {
      findAll: jest.fn(),
      updateBalance: jest.fn().mockResolvedValue(null),
      getBalanceSnapshot: jest.fn(),
    };
    const service = new UpdateAvatarBalanceService(repo);

    await expect(
      service.execute('unknown', { powerEnabled: false }),
    ).rejects.toThrow(NotFoundException);
  });

  it('updates balance and triggers game-engine hot-reload', async () => {
    const updatedAvatar = new AvatarModel(
      'dragon',
      'Draco',
      'Roar',
      'Tierra Calcinada',
      'Quema opciones',
      'SCORCHED_EARTH',
      'OFFENSIVE',
      true,
      true,
      'power-dragon',
      true,
      'https://cdn.quizpit.tech/dragon.riv',
      'https://cdn.quizpit.tech/dragon.webp',
      true,
      4,
      { penaltyRatio: 0.35, burnedOptions: 1 },
      2,
    );

    const repo: IAvatarRepository = {
      findAll: jest.fn(),
      updateBalance: jest.fn().mockResolvedValue(updatedAvatar),
      getBalanceSnapshot: jest.fn(),
    };
    const service = new UpdateAvatarBalanceService(repo);

    const result = await service.execute('dragon', {
      rechargeRounds: 4,
      powerParams: { penaltyRatio: 0.35 },
    });

    expect(result.balanceVersion).toBe(2);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/rooms/internal/reload-balance'),
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
