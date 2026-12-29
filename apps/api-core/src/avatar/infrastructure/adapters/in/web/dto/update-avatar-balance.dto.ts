import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { PowerBalanceParams } from '@quizpit/contracts';

export class UpdateAvatarBalanceDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  isUnlocked?: boolean;

  @IsOptional()
  @IsString()
  riveUrl?: string | null;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string | null;

  @IsOptional()
  @IsString()
  powerName?: string;

  @IsOptional()
  @IsString()
  powerDescription?: string;

  @IsOptional()
  @IsBoolean()
  powerEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  rechargeRounds?: number;

  @IsOptional()
  @IsObject()
  powerParams?: PowerBalanceParams;
}
