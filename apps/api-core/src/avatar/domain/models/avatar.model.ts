import type { PowerBalanceParams } from '@quizpit/contracts';

export class AvatarModel {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly phrase: string,
    public readonly powerName: string,
    public readonly powerDescription: string,
    public readonly effectType: string,
    public readonly powerType: string,
    public readonly isMythic: boolean,
    public readonly isUnlocked: boolean,
    public readonly superPowerId?: string | null,
    public readonly isEnabled: boolean = true,
    public readonly riveUrl?: string | null,
    public readonly thumbnailUrl?: string | null,
    public readonly powerEnabled: boolean = true,
    public readonly rechargeRounds: number = 5,
    public readonly powerParams: PowerBalanceParams = {},
    public readonly balanceVersion: number = 1,
  ) {}
}
