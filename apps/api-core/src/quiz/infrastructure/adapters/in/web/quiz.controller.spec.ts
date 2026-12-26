import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { QuizController } from './quiz.controller';
import { CreateQuizService } from '@/quiz/application/services/create-quiz.service';
import { CategoryService } from '@/quiz/application/services/category.service';
import { GenerateQuizFromPdfService } from '@/quiz/application/services/generate-quiz-from-pdf.service';
import { QUIZ_REPOSITORY } from '@/quiz/domain/ports/out/quiz.repository';
import { AI_QUIZ_GENERATOR_PORT } from '@/quiz/domain/ports/out/ai-quiz-generator.port';

describe('QuizController', () => {
  let controller: QuizController;
  let createQuizServiceMock: { execute: jest.Mock };
  let categoryServiceMock: { getCategories: jest.Mock; createCategory: jest.Mock };
  let generateQuizFromPdfServiceMock: { execute: jest.Mock };
  let quizRepositoryMock: {
    findQuizById: jest.Mock;
    findQuizzesByCategory: jest.Mock;
    updateQuiz: jest.Mock;
    deleteQuiz: jest.Mock;
    ensureAuthorExists: jest.Mock;
  };
  let aiQuizGeneratorMock: {
    listAvailableModels: jest.Mock;
    generateQuestions: jest.Mock;
    generateFullQuiz: jest.Mock;
    generateFromPdfBuffer: jest.Mock;
  };

  beforeEach(async () => {
    createQuizServiceMock = { execute: jest.fn() };
    categoryServiceMock = { getCategories: jest.fn(), createCategory: jest.fn() };
    generateQuizFromPdfServiceMock = { execute: jest.fn() };
    quizRepositoryMock = {
      findQuizById: jest.fn(),
      findQuizzesByCategory: jest.fn(),
      updateQuiz: jest.fn(),
      deleteQuiz: jest.fn(),
      ensureAuthorExists: jest.fn(),
    };
    aiQuizGeneratorMock = {
      listAvailableModels: jest.fn(),
      generateQuestions: jest.fn(),
      generateFullQuiz: jest.fn(),
      generateFromPdfBuffer: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QuizController],
      providers: [
        { provide: CreateQuizService, useValue: createQuizServiceMock },
        { provide: CategoryService, useValue: categoryServiceMock },
        { provide: QUIZ_REPOSITORY, useValue: quizRepositoryMock },
        { provide: AI_QUIZ_GENERATOR_PORT, useValue: aiQuizGeneratorMock },
        {
          provide: GenerateQuizFromPdfService,
          useValue: generateQuizFromPdfServiceMock,
        },
      ],
    }).compile();

    controller = module.get<QuizController>(QuizController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('RF-04 - Categorías', () => {
    it('debe delegar getCategories con hasQuestions=true', async () => {
      categoryServiceMock.getCategories.mockResolvedValue([]);
      await controller.getCategories('true');
      expect(categoryServiceMock.getCategories).toHaveBeenCalledWith(true);
    });

    it('debe delegar createCategory al servicio', async () => {
      const dto = { name: 'Ciencia', description: 'Desc' };
      categoryServiceMock.createCategory.mockResolvedValue({ id: 'CIENCIA', ...dto });
      const res = await controller.createCategory(dto);
      expect(categoryServiceMock.createCategory).toHaveBeenCalledWith(dto);
      expect(res.id).toBe('CIENCIA');
    });
  });

  describe('RF-02 - Edición de Cuestionarios', () => {
    it('debe sincronizar el autor y actualizar el cuestionario', async () => {
      const quizId = 'quiz-123';
      const mockUserReq = {
        user: {
          id: 'usr-999',
          email: 'admin@quizpit.com',
          firstName: 'Admin',
          lastName: 'User',
        },
      };
      const updateBody = {
        title: 'Quiz de Historia Modificado',
        description: 'Descripción actualizada',
        categoryId: 'HISTORIA',
        questions: [
          {
            id: 'q-1',
            text: '¿En qué año terminó la Segunda Guerra Mundial?',
            timeLimit: 30,
            options: [
              { id: 'o-1', text: '1945', isCorrect: true },
              { id: 'o-2', text: '1939', isCorrect: false },
            ],
          },
        ],
      };

      quizRepositoryMock.ensureAuthorExists.mockResolvedValue(undefined);
      quizRepositoryMock.updateQuiz.mockResolvedValue({
        id: quizId,
        ...updateBody,
        authorId: 'usr-999',
      });

      const result = await controller.updateQuiz(quizId, updateBody, mockUserReq);

      expect(quizRepositoryMock.ensureAuthorExists).toHaveBeenCalledWith({
        id: 'usr-999',
        email: 'admin@quizpit.com',
        name: 'Admin User',
      });
      expect(quizRepositoryMock.updateQuiz).toHaveBeenCalledWith(quizId, {
        title: 'Quiz de Historia Modificado',
        description: 'Descripción actualizada',
        categoryId: 'HISTORIA',
        authorId: 'usr-999',
        questions: [
          {
            id: 'q-1',
            text: '¿En qué año terminó la Segunda Guerra Mundial?',
            timeLimit: 30,
            options: [
              { id: 'o-1', text: '1945', isCorrect: true },
              { id: 'o-2', text: '1939', isCorrect: false },
            ],
          },
        ],
      });
      expect(result.id).toBe(quizId);
    });
  });

  describe('RF-03 - Eliminación de Cuestionarios', () => {
    it('debe eliminar un cuestionario existente y retornar confirmación', async () => {
      quizRepositoryMock.deleteQuiz.mockResolvedValue(undefined);
      const result = await controller.deleteQuiz('quiz-123');
      expect(quizRepositoryMock.deleteQuiz).toHaveBeenCalledWith('quiz-123');
      expect(result).toEqual({ success: true });
    });

    it('debe propagar NotFoundException cuando el repositorio falla', async () => {
      quizRepositoryMock.deleteQuiz.mockRejectedValue(
        new NotFoundException('Cuestionario no encontrado'),
      );
      await expect(controller.deleteQuiz('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('Seguridad PDF (Magic Bytes)', () => {
    it('debe rechazar archivos cuya firma binaria no corresponde a %PDF', async () => {
      const fakeFile = {
        originalname: 'evil.pdf',
        buffer: Buffer.from('MZ90fake-exe'),
      };

      await expect(
        controller.generateFromPdf(fakeFile, 'host-1'),
      ).rejects.toThrow(ConflictException);
      expect(generateQuizFromPdfServiceMock.execute).not.toHaveBeenCalled();
    });

    it('debe aceptar archivos con firma %PDF válida y delegar al caso de uso', async () => {
      const validPdf = {
        originalname: 'notes.pdf',
        buffer: Buffer.from('%PDF-1.7 content'),
      };
      generateQuizFromPdfServiceMock.execute.mockResolvedValue({
        quizId: 'q1',
        roomId: 'ABC123',
      });

      const res = await controller.generateFromPdf(validPdf, 'host-1');

      expect(generateQuizFromPdfServiceMock.execute).toHaveBeenCalledWith(
        validPdf.buffer,
        'notes.pdf',
        'host-1',
      );
      expect(res.roomId).toBe('ABC123');
    });
  });
});
