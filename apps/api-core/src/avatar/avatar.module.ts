import { Module } from '@nestjs/common';
import { AvatarController } from '@/avatar/infrastructure/adapters/in/web/avatar.controller';
import { GetAvatarsService } from '@/avatar/application/services/get-avatars.service';
import { UpdateAvatarBalanceService } from '@/avatar/application/services/update-avatar-balance.service';
import { PrismaAvatarRepository } from '@/avatar/infrastructure/adapters/out/persistence/prisma-avatar.repository';
import { AVATAR_REPOSITORY } from '@/avatar/domain/ports/out/avatar.repository';

@Module({
  controllers: [AvatarController],
  providers: [
    {
      provide: 'IGetAvatarsUseCase',
      useClass: GetAvatarsService,
    },
    UpdateAvatarBalanceService,
    {
      provide: AVATAR_REPOSITORY,
      useClass: PrismaAvatarRepository,
    },
  ],
})
export class AvatarModule {}
