import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { GenerateQuizFromPdfService } from './generate-quiz-from-pdf.service';
import { AI_QUIZ_GENERATOR_PORT } from '@/quiz/domain/ports/out/ai-quiz-generator.port';
import { QUIZ_REPOSITORY } from '@/quiz/domain/ports/out/quiz.repository';
import { CATEGORY_REPOSITORY } from '@/quiz/domain/ports/out/category.repository';
import { GAME_ENGINE_PORT } from '@/quiz/domain/ports/out/game-engine.port';
import { ContentModeratorService } from '@/quiz/domain/services/content-moderator.service';

describe('GenerateQuizFromPdfService', () => {
  let service: GenerateQuizFromPdfService;
  let aiGeneratorMock: { generateFromPdfBuffer: jest.Mock };
  let quizRepositoryMock: {
    ensureAuthorExists: jest.Mock;
    createQuiz: jest.Mock;
    updateQuiz: jest.Mock;
  };
  let categoryRepositoryMock: { upsert: jest.Mock };
  let gameEnginePortMock: { createRoom: jest.Mock; updateRoomQuiz: jest.Mock };

  beforeEach(async () => {
    aiGeneratorMock = {
      generateFromPdfBuffer: jest.fn().mockResolvedValue({
        title: 'Biología Celular',
        description: 'Resumen',
        topic: 'Biología',
        questions: [],
      }),
    };
    quizRepositoryMock = {
      ensureAuthorExists: jest.fn().mockResolvedValue(undefined),
      createQuiz: jest.fn().mockResolvedValue({
        id: 'quiz-1',
        title: 'Generando Quiz...',
        categoryId: 'random',
        questions: [],
      }),
      updateQuiz: jest.fn().mockResolvedValue({
        id: 'quiz-1',
        questions: [],
      }),
    };
    categoryRepositoryMock = {
      upsert: jest.fn().mockResolvedValue({ id: 'biologia', name: 'Biología' }),
    };
    gameEnginePortMock = {
      createRoom: jest.fn().mockResolvedValue({ roomId: 'ROOM42' }),
      updateRoomQuiz: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateQuizFromPdfService,
        ContentModeratorService,
        { provide: AI_QUIZ_GENERATOR_PORT, useValue: aiGeneratorMock },
        { provide: QUIZ_REPOSITORY, useValue: quizRepositoryMock },
        { provide: CATEGORY_REPOSITORY, useValue: categoryRepositoryMock },
        { provide: GAME_ENGINE_PORT, useValue: gameEnginePortMock },
      ],
    }).compile();

    service = module.get<GenerateQuizFromPdfService>(GenerateQuizFromPdfService);
  });

  it('debe rechazar si falta el buffer o el hostId', async () => {
    await expect(
      service.execute(null as any, 'a.pdf', 'host-1'),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.execute(Buffer.from('%PDF'), 'a.pdf', ''),
    ).rejects.toThrow(ConflictException);
  });

  it('debe crear el quiz pendiente, abrir sala en game-engine y devolver el roomId inmediatamente', async () => {
    const result = await service.execute(
      Buffer.from('%PDF-1.4 test'),
      'apuntes.pdf',
      'device-123',
    );

    expect(quizRepositoryMock.ensureAuthorExists).toHaveBeenCalledWith({
      id: 'device-123',
      email: 'guest-device-123@quizpit.tech',
      name: 'Guest User',
    });
    expect(quizRepositoryMock.createQuiz).toHaveBeenCalledTimes(1);
    expect(gameEnginePortMock.createRoom).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      quizId: 'quiz-1',
      roomId: 'ROOM42',
      title: 'Generando Quiz...',
      questionCount: 0,
    });
  });
});
