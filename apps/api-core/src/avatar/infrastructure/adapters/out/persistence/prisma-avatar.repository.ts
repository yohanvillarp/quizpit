import { Injectable } from '@nestjs/common';
import {
  DEFAULT_POWER_PARAMS,
  DEFAULT_POWER_RECHARGE_ROUNDS,
  type BalanceSnapshotDto,
  type PowerBalanceParams,
} from '@quizpit/contracts';
import type {
  IAvatarRepository,
  UpdateAvatarBalanceInput,
} from '@/avatar/domain/ports/out/avatar.repository';
import { AvatarModel } from '@/avatar/domain/models/avatar.model';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class PrismaAvatarRepository implements IAvatarRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mergePowerParams(
    avatarId: string,
    rawParams: unknown,
  ): PowerBalanceParams {
    const defaults = DEFAULT_POWER_PARAMS[avatarId] || {};
    if (!rawParams || typeof rawParams !== 'object' || Array.isArray(rawParams)) {
      return { ...defaults };
    }
    return { ...defaults, ...(rawParams as PowerBalanceParams) };
  }

  private mapAvatar(avatar: any): AvatarModel {
    const sp = avatar.superPower;
    return new AvatarModel(
      avatar.id,
      avatar.name,
      avatar.phrase,
      sp?.name || '',
      sp?.description || '',
      sp?.effectType || '',
      sp?.powerType || 'SPECIAL',
      avatar.isMythic,
      avatar.isUnlocked,
      avatar.superPowerId ?? null,
      avatar.isEnabled ?? true,
      avatar.riveUrl ?? null,
      avatar.thumbnailUrl ?? null,
      sp?.isEnabled ?? true,
      sp?.rechargeRounds ?? DEFAULT_POWER_RECHARGE_ROUNDS,
      this.mergePowerParams(avatar.id, sp?.params),
      sp?.version ?? 1,
    );
  }

  async findAll(): Promise<AvatarModel[]> {
    const avatars = await this.prisma.avatar.findMany({
      include: {
        superPower: true,
      },
      orderBy: { id: 'asc' },
    });

    return avatars.map((avatar) => this.mapAvatar(avatar));
  }

  async updateBalance(
    avatarId: string,
    input: UpdateAvatarBalanceInput,
  ): Promise<AvatarModel | null> {
    const existing = await this.prisma.avatar.findUnique({
      where: { id: avatarId },
      include: { superPower: true },
    });
    if (!existing) return null;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.superPowerId) {
        const currentParams = this.mergePowerParams(
          existing.id,
          existing.superPower?.params,
        );
        const nextParams = input.powerParams
          ? { ...currentParams, ...input.powerParams }
          : currentParams;

        await tx.superPower.update({
          where: { id: existing.superPowerId },
          data: {
            ...(input.powerName !== undefined ? { name: input.powerName } : {}),
            ...(input.powerDescription !== undefined
              ? { description: input.powerDescription }
              : {}),
            ...(input.powerEnabled !== undefined
              ? { isEnabled: input.powerEnabled }
              : {}),
            ...(input.rechargeRounds !== undefined
              ? { rechargeRounds: input.rechargeRounds }
              : {}),
            ...(input.powerParams !== undefined
              ? { params: nextParams as any }
              : {}),
            version: { increment: 1 },
          },
        });
      }

      return tx.avatar.update({
        where: { id: avatarId },
        data: {
          ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
          ...(input.isUnlocked !== undefined
            ? { isUnlocked: input.isUnlocked }
            : {}),
          ...(input.riveUrl !== undefined ? { riveUrl: input.riveUrl } : {}),
          ...(input.thumbnailUrl !== undefined
            ? { thumbnailUrl: input.thumbnailUrl }
            : {}),
        },
        include: { superPower: true },
      });
    });

    return this.mapAvatar(updated);
  }

  async getBalanceSnapshot(): Promise<BalanceSnapshotDto> {
    const avatars = await this.findAll();
    const powers: BalanceSnapshotDto['powers'] = {};
    let maxVersion = 1;

    for (const avatar of avatars) {
      if (avatar.balanceVersion > maxVersion) {
        maxVersion = avatar.balanceVersion;
      }
      powers[avatar.id] = {
        avatarId: avatar.id,
        powerId: avatar.superPowerId || avatar.id,
        powerName: avatar.powerName,
        effectType: avatar.effectType,
        powerType: avatar.powerType,
        isEnabled: avatar.isEnabled && avatar.powerEnabled,
        rechargeRounds: avatar.rechargeRounds,
        params: avatar.powerParams,
        version: avatar.balanceVersion,
      };
    }

    return {
      version: maxVersion,
      fetchedAt: Date.now(),
      powers,
    };
  }
}
