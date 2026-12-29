import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { IGetAvatarsUseCase } from '@/avatar/domain/ports/in/get-avatars.usecase';
import { UpdateAvatarBalanceService } from '@/avatar/application/services/update-avatar-balance.service';
import { UpdateAvatarBalanceDto } from '@/avatar/infrastructure/adapters/in/web/dto/update-avatar-balance.dto';
import { ClerkAuthGuard } from '@/shared/infrastructure/guards/clerk-auth.guard';
import { Roles } from '@/shared/domain/decorators/roles.decorator';

@Controller('avatars')
export class AvatarController {
  constructor(
    @Inject('IGetAvatarsUseCase')
    private readonly getAvatarsUseCase: IGetAvatarsUseCase,
    private readonly updateAvatarBalanceService: UpdateAvatarBalanceService,
  ) {}

  @Get()
  async getAvatars() {
    return this.getAvatarsUseCase.execute();
  }

  @Get('balance-snapshot')
  async getBalanceSnapshot() {
    return this.updateAvatarBalanceService.getBalanceSnapshot();
  }

  @Put(':id/balance')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async updateAvatarBalance(
    @Param('id') id: string,
    @Body() body: UpdateAvatarBalanceDto,
  ) {
    return this.updateAvatarBalanceService.execute(id, body);
  }
}
