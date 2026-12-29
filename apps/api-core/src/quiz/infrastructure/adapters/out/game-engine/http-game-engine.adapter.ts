import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import {
  IGameEnginePort,
  CreateRoomRequest,
  CreateRoomResponse,
} from '@/quiz/domain/ports/out/game-engine.port';
import { QuestionModel } from '@/quiz/domain/models/quiz.model';

@Injectable()
export class HttpGameEngineAdapter implements IGameEnginePort {
  private readonly logger = new Logger(HttpGameEngineAdapter.name);
  private readonly gameEngineUrl =
    process.env.GAME_ENGINE_URL || 'http://localhost:3002/api';

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const internalApiKey = process.env.INTERNAL_API_KEY?.trim();
    if (internalApiKey) {
      headers['x-internal-api-key'] = internalApiKey;
    }
    return headers;
  }

  async createRoom(request: CreateRoomRequest): Promise<CreateRoomResponse> {
    try {
      const payload = {
        quizId: request.quiz.id,
        categoryId: request.quiz.categoryId,
        gameModeId: 'NORMAL',
        visibility: 'PUBLIC',
        hostId: request.hostId,
        force: true,
      };

      this.logger.debug(
        `Sending create room request to Game Engine: ${this.gameEngineUrl}/rooms`,
      );

      const response = await fetch(`${this.gameEngineUrl}/rooms`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `Error from Game Engine: ${response.status} - ${errorText}`,
        );
        throw new Error(`Failed to create room: ${response.statusText}`);
      }

      const data = await response.json();
      return {
        roomId: data.roomId,
      };
    } catch (error: any) {
      this.logger.error(`Failed to connect to Game Engine: ${error.message}`);
      throw new InternalServerErrorException(
        'No se pudo inicializar la sala de juego en el servidor.',
      );
    }
  }

  async updateRoomQuiz(
    roomId: string,
    questions: QuestionModel[],
  ): Promise<void> {
    const response = await fetch(
      `${this.gameEngineUrl}/rooms/${roomId}/quiz`,
      {
        method: 'PUT',
        headers: this.buildHeaders(),
        body: JSON.stringify({ questions }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(
        `Failed to push quiz to Game Engine room ${roomId}: ${response.status} - ${errorText}`,
      );
      throw new InternalServerErrorException(
        'No se pudieron enviar las preguntas a la sala de juego.',
      );
    }
  }
}
