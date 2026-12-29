import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  DEFAULT_POWER_PARAMS,
  DEFAULT_POWER_RECHARGE_ROUNDS,
  type BalanceSnapshotDto,
  type PowerBalanceConfigDto,
} from '@quizpit/contracts';

@Injectable()
export class BalanceRegistryService implements OnModuleInit {
  private readonly logger = new Logger(BalanceRegistryService.name);
  private snapshot: BalanceSnapshotDto = this.buildDefaultSnapshot();

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    void this.reload();
  }

  private buildDefaultSnapshot(): BalanceSnapshotDto {
    const powers: Record<string, PowerBalanceConfigDto> = {};
    for (const [avatarId, params] of Object.entries(DEFAULT_POWER_PARAMS)) {
      powers[avatarId] = {
        avatarId,
        powerId: avatarId,
        powerName: avatarId,
        effectType: avatarId,
        powerType: 'SPECIAL',
        isEnabled: true,
        rechargeRounds: DEFAULT_POWER_RECHARGE_ROUNDS,
        params: { ...params },
        version: 1,
      };
    }

    return {
      version: 1,
      fetchedAt: Date.now(),
      powers,
    };
  }

  getSnapshot(): BalanceSnapshotDto {
    const clonedPowers: Record<string, PowerBalanceConfigDto> = {};
    for (const [key, cfg] of Object.entries(this.snapshot.powers)) {
      clonedPowers[key] = {
        ...cfg,
        params: { ...cfg.params },
      };
    }
    return {
      version: this.snapshot.version,
      fetchedAt: this.snapshot.fetchedAt,
      powers: clonedPowers,
    };
  }

  setSnapshot(snapshot: BalanceSnapshotDto): void {
    this.snapshot = snapshot;
  }

  async reload(): Promise<BalanceSnapshotDto> {
    const apiCoreUrl = process.env.API_CORE_URL || 'http://localhost:3000/api';
    const headers: Record<string, string> = {};
    const internalKey = process.env.INTERNAL_API_KEY?.trim();
    if (internalKey) {
      headers['x-internal-api-key'] = internalKey;
    }

    try {
      const response = await fetch(`${apiCoreUrl}/avatars/balance-snapshot`, {
        headers,
      });
      if (!response.ok) {
        this.logger.warn(
          `Balance snapshot fetch failed with HTTP ${response.status}; keeping cached version ${this.snapshot.version}`,
        );
        return this.snapshot;
      }

      const data = (await response.json()) as BalanceSnapshotDto;
      if (data && data.powers && typeof data.powers === 'object') {
        this.snapshot = data;
        this.logger.log(
          `Loaded LiveOps balance snapshot v${this.snapshot.version} (${Object.keys(this.snapshot.powers).length} powers)`,
        );
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Could not reach api-core for balance snapshot (${message}); using cached v${this.snapshot.version}`,
      );
    }

    return this.snapshot;
  }
}
