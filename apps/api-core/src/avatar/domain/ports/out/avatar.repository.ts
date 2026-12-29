import type {
  BalanceSnapshotDto,
  PowerBalanceParams,
} from '@quizpit/contracts';
import { AvatarModel } from '@/avatar/domain/models/avatar.model';

export const AVATAR_REPOSITORY = Symbol('AVATAR_REPOSITORY');

export interface UpdateAvatarBalanceInput {
  isEnabled?: boolean;
  isUnlocked?: boolean;
  riveUrl?: string | null;
  thumbnailUrl?: string | null;
  powerName?: string;
  powerDescription?: string;
  powerEnabled?: boolean;
  rechargeRounds?: number;
  powerParams?: PowerBalanceParams;
}

export interface IAvatarRepository {
  findAll(): Promise<AvatarModel[]>;
  updateBalance(
    avatarId: string,
    input: UpdateAvatarBalanceInput,
  ): Promise<AvatarModel | null>;
  getBalanceSnapshot(): Promise<BalanceSnapshotDto>;
}
