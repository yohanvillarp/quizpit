import {
  Controller,
  Post,
  Body,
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
import { ThrottlerGuard } from '@nestjs/throttler';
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

@Controller('api/rooms')
@UseGuards(ThrottlerGuard)
export class GameController {
  private readonly logger = new Logger(GameController.name);

  constructor(
    private readonly gameService: GameService,
    @Inject(QUIZ_CATALOG_PORT)
    private readonly quizCatalog: IQuizCatalogPort,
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
    try {
      const selection = await this.quizCatalog.fetchQuestionsForRoom({
        categoryId: payload.categoryId,
        quizId: payload.quizId,
        questionCount: payload.questionCount,
      });

      const roomId = this.gameService.createRoom(
        payload.categoryId || 'random',
        selection.roomTitle,
        selection.quizDescription,
        selection.categoryName,
        payload.visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE',
        payload.gameModeId || 'NORMAL',
        payload.hostId,
        selection.questions,
        payload.force,
        payload.maxPlayers || 10,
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

  @Put(':roomId/quiz')
  async updateRoomQuiz(
    @Param('roomId') roomId: string,
    @Body() payload: { questions: Question[] },
  ) {
    try {
      this.gameService.updateRoomQuiz(roomId, payload.questions);
      return { success: true };
    } catch (e) {
      this.logger.error('Error updating room quiz', e);
      throw new InternalServerErrorException('No se pudo actualizar el quiz');
    }
  }
}
