import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  BalanceSnapshotDto,
  PowerBalanceParams,
} from '@quizpit/contracts';
import {
  AVATAR_REPOSITORY,
  type IAvatarRepository,
  type UpdateAvatarBalanceInput,
} from '@/avatar/domain/ports/out/avatar.repository';
import { AvatarModel } from '@/avatar/domain/models/avatar.model';

@Injectable()
export class UpdateAvatarBalanceService {
  private readonly logger = new Logger(UpdateAvatarBalanceService.name);
  private readonly gameEngineUrl =
    process.env.GAME_ENGINE_URL || 'http://localhost:3002/api';

  constructor(
    @Inject(AVATAR_REPOSITORY)
    private readonly avatarRepository: IAvatarRepository,
  ) {}

  async getBalanceSnapshot(): Promise<BalanceSnapshotDto> {
    return this.avatarRepository.getBalanceSnapshot();
  }

  async execute(
    avatarId: string,
    input: UpdateAvatarBalanceInput,
  ): Promise<AvatarModel> {
    if (input.powerParams) {
      this.validatePowerParams(input.powerParams);
    }

    const updated = await this.avatarRepository.updateBalance(avatarId, input);
    if (!updated) {
      throw new NotFoundException(`Avatar '${avatarId}' no encontrado.`);
    }

    await this.notifyGameEngineReload();
    return updated;
  }

  private validatePowerParams(params: PowerBalanceParams): void {
    const checkRange = (
      key: keyof PowerBalanceParams,
      min: number,
      max: number,
    ) => {
      const value = params[key];
      if (value === undefined) return;
      if (typeof value !== 'number' || Number.isNaN(value) || value < min || value > max) {
        throw new BadRequestException(
          `Parametro '${String(key)}' fuera de rango (${min}..${max}).`,
        );
      }
    };

    checkRange('stealRatio', 0, 1);
    checkRange('bonusRatio', 0, 2);
    checkRange('penaltyRatio', 0, 2);
    checkRange('bonusPoints', 0, 5000);
    checkRange('removedCount', 1, 3);
    checkRange('burnedOptions', 1, 3);
    checkRange('silenceRounds', 1, 5);
    checkRange('durationMs', 500, 15000);
    checkRange('speedThresholdMs', 1000, 30000);
  }

  private async notifyGameEngineReload(): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const internalKey = process.env.INTERNAL_API_KEY?.trim();
    if (internalKey) {
      headers['x-internal-api-key'] = internalKey;
    }

    try {
      const response = await fetch(
        `${this.gameEngineUrl}/rooms/internal/reload-balance`,
        {
          method: 'POST',
          headers,
        },
      );
      if (!response.ok) {
        this.logger.warn(
          `Game engine balance reload returned HTTP ${response.status}`,
        );
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Could not notify game-engine balance reload (will refresh on next sync): ${message}`,
      );
    }
  }
}
