import { Injectable, Inject, ConflictException, Logger } from '@nestjs/common';
import {
  AI_QUIZ_GENERATOR_PORT,
  type IAiQuizGeneratorPort,
} from '@/quiz/domain/ports/out/ai-quiz-generator.port';
import { ContentModeratorService } from '@/quiz/domain/services/content-moderator.service';
import {
  QUIZ_REPOSITORY,
  type IQuizRepository,
} from '@/quiz/domain/ports/out/quiz.repository';
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from '@/quiz/domain/ports/out/category.repository';
import { CategoryModel } from '@/quiz/domain/models/category.model';
import {
  GAME_ENGINE_PORT,
  type IGameEnginePort,
} from '@/quiz/domain/ports/out/game-engine.port';

@Injectable()
export class GenerateQuizFromPdfService {
  private readonly logger = new Logger(GenerateQuizFromPdfService.name);

  constructor(
    @Inject(AI_QUIZ_GENERATOR_PORT)
    private readonly aiQuizGenerator: IAiQuizGeneratorPort,
    @Inject(QUIZ_REPOSITORY)
    private readonly quizRepository: IQuizRepository,
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepository: ICategoryRepository,
    @Inject(GAME_ENGINE_PORT)
    private readonly gameEnginePort: IGameEnginePort,
    private readonly contentModerator: ContentModeratorService,
  ) {}

  async execute(
    fileBuffer: Buffer,
    filename: string,
    hostId: string,
  ): Promise<any> {
    if (!fileBuffer) {
      throw new ConflictException(
        'No se proporcionó ningún buffer de archivo PDF.',
      );
    }

    if (!hostId) {
      throw new ConflictException(
        'No se proporcionó el hostId (deviceId) del usuario.',
      );
    }

    await this.quizRepository.ensureAuthorExists({
      id: hostId,
      email: `guest-${hostId}@quizpit.tech`,
      name: 'Guest User',
    });

    await this.categoryRepository.upsert(
      new CategoryModel(
        'random',
        'Categoria Aleatoria',
        'Categoria temporal para quizzes generados por IA',
      ),
    );

    const pendingQuiz = await this.quizRepository.createQuiz({
      title: 'Generando Quiz...',
      description: 'Generando con IA',
      categoryId: 'random',
      authorId: hostId,
      questions: [],
    });

    const gameEngineResponse = await this.gameEnginePort.createRoom({
      quiz: pendingQuiz,
      hostId,
    });

    this.generateInBackground(
      fileBuffer,
      filename,
      hostId,
      pendingQuiz.id,
      gameEngineResponse.roomId,
    ).catch((err) => {
      this.logger.error('Background AI generation failed', err);
    });

    return {
      quizId: pendingQuiz.id,
      roomId: gameEngineResponse.roomId,
      title: pendingQuiz.title,
      questionCount: 0,
    };
  }

  private async generateInBackground(
    fileBuffer: Buffer,
    filename: string,
    hostId: string,
    quizId: string,
    roomId: string,
  ) {
    let generatedData: any;
    try {
      generatedData = await this.aiQuizGenerator.generateFromPdfBuffer(
        fileBuffer,
        filename,
      );
    } catch (error: any) {
      this.contentModerator.handlePotentialSafetyError(error);
      throw new ConflictException(
        'Hubo un error al generar el cuestionario: ' +
          (error.message || 'Error desconocido'),
      );
    }

    const topicName = generatedData.topic || 'Categoría Aleatoria';
    const categoryId = topicName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await this.categoryRepository.upsert(
      new CategoryModel(categoryId, topicName, 'Categoría detectada por IA'),
    );

    const savedQuiz = await this.quizRepository.updateQuiz(quizId, {
      title: generatedData.title || 'Quiz desde PDF',
      description:
        generatedData.description || 'Generado automáticamente con IA.',
      categoryId,
      authorId: hostId,
      questions: generatedData.questions.map((q: any) => ({
        id: '',
        text: q.text,
        timeLimit: q.timeLimit || 20,
        maxPoints: 1000,
        options: q.options.map((o: any) => ({
          id: '',
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      })),
    });

    await this.gameEnginePort.updateRoomQuiz(roomId, savedQuiz.questions);
  }
}
