import {
  Controller,
  Post,
  Body,
  BadRequestException,
  InternalServerErrorException,
  Get,
  HttpException,
  HttpStatus,
  UseGuards,
  Logger,
  Param,
  Delete,
  Query,
  Put,
  Inject,
} from '@nestjs/common';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import {
  GameService,
  Question,
  RoomAlreadyExistsException,
} from '@/game/application/services/game.service';
import type { GameModeId } from '@/game/domain/models/game-mode';
import {
  QUIZ_CATALOG_PORT,
  type IQuizCatalogPort,
} from '@/game/domain/ports/out/quiz-catalog.port';
import { InternalApiKeyGuard } from '@/game/infrastructure/guards/internal-api-key.guard';
import { BalanceRegistryService } from '@/game/application/services/balance-registry.service';

@Controller('api/rooms')
@UseGuards(ThrottlerGuard)
export class GameController {
  private readonly logger = new Logger(GameController.name);

  constructor(
    private readonly gameService: GameService,
    @Inject(QUIZ_CATALOG_PORT)
    private readonly quizCatalog: IQuizCatalogPort,
    private readonly balanceRegistry: BalanceRegistryService,
  ) {}

  @Get()
  getPublicRooms() {
    return this.gameService.getPublicRooms();
  }

  @Get('active-host/:hostId')
  getActiveHostRoom(@Param('hostId') hostId: string) {
    const room = this.gameService.getActiveRoomForHost(hostId);
    if (!room) {
      throw new HttpException('No active room', HttpStatus.NOT_FOUND);
    }
    return { roomId: room.roomId, quizTitle: room.quizTitle };
  }

  @Delete(':roomId')
  deleteRoom(@Param('roomId') roomId: string, @Query('hostId') hostId: string) {
    try {
      const room = this.gameService.getRoom(roomId);
      if (room.hostId === hostId) {
        this.gameService.destroyRoom(
          roomId,
          'El anfitrión ha destruido la sala manualmente.',
        );
        return { success: true };
      }
      throw new HttpException('No tienes permisos', HttpStatus.FORBIDDEN);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException('Sala no encontrada', HttpStatus.NOT_FOUND);
    }
  }

  @Post()
  async createRoom(
    @Body()
    payload: {
      categoryId: string;
      quizId?: string;
      gameModeId: GameModeId;
      visibility: string;
      hostId: string;
      force?: boolean;
      maxPlayers?: number;
      questionCount?: number;
    },
  ) {
    if (!payload?.hostId || typeof payload.hostId !== 'string') {
      throw new BadRequestException('hostId es requerido');
    }

    const boundedMaxPlayers = Math.min(
      50,
      Math.max(2, Number(payload.maxPlayers) || 10),
    );

    try {
      const selection = await this.quizCatalog.fetchQuestionsForRoom({
        categoryId: payload.categoryId,
        quizId: payload.quizId,
        questionCount: payload.questionCount,
      });

      const roomId = this.gameService.createRoom(
        payload.quizId || payload.categoryId || 'random',
        selection.roomTitle,
        selection.quizDescription,
        selection.categoryName,
        payload.visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE',
        payload.gameModeId || 'NORMAL',
        payload.hostId,
        selection.questions,
        payload.force,
        boundedMaxPlayers,
      );

      return { roomId, status: 'success' };
    } catch (error: any) {
      if (error instanceof RoomAlreadyExistsException) {
        throw new HttpException(
          {
            status: 'error',
            errorCode: 'ROOM_ALREADY_EXISTS',
            message: error.message,
            previousRoomId: error.previousRoomId,
          },
          HttpStatus.CONFLICT,
        );
      }
      this.logger.error(
        'Error al invocar ApiCore o crear sala: ' +
          (error?.stack || error?.message || error),
      );
      throw new InternalServerErrorException(
        'No se pudo inicializar la partida',
      );
    }
  }

  @Post('internal/reload-balance')
  @SkipThrottle()
  @UseGuards(InternalApiKeyGuard)
  async reloadBalance() {
    const snapshot = await this.balanceRegistry.reload();
    return {
      success: true,
      version: snapshot.version,
      powersCount: Object.keys(snapshot.powers).length,
    };
  }

  @Put(':roomId/quiz')
  @SkipThrottle()
  @UseGuards(InternalApiKeyGuard)
  async updateRoomQuiz(
    @Param('roomId') roomId: string,
    @Body() payload: { questions: Question[] },
  ) {
    if (!payload || !Array.isArray(payload.questions) || payload.questions.length === 0) {
      throw new BadRequestException('questions debe ser un arreglo no vacio');
    }
    try {
      this.gameService.updateRoomQuiz(roomId, payload.questions);
      return { success: true };
    } catch (e) {
      this.logger.error('Error updating room quiz', e);
      throw new InternalServerErrorException('No se pudo actualizar el quiz');
    }
  }
}
