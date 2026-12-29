import {
  Controller,
  Post,
  Body,
  Get,
  Put,
  Delete,
  Param,
  UseGuards,
  Req,
  Inject,
  ConflictException,
  NotFoundException,
  Query,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { timingSafeEqual } from 'crypto';
import { verifyToken } from '@clerk/clerk-sdk-node';
import { CreateQuizService } from '@/quiz/application/services/create-quiz.service';
import { CategoryService } from '@/quiz/application/services/category.service';
import { GenerateQuizFromPdfService } from '@/quiz/application/services/generate-quiz-from-pdf.service';
import { QuizModel } from '@/quiz/domain/models/quiz.model';
import { ClerkAuthGuard } from '@/shared/infrastructure/guards/clerk-auth.guard';
import { PdfRateLimitGuard } from '@/shared/infrastructure/guards/pdf-rate-limit.guard';
import { Roles } from '@/shared/domain/decorators/roles.decorator';
import {
  QUIZ_REPOSITORY,
  type IQuizRepository,
} from '@/quiz/domain/ports/out/quiz.repository';
import {
  AI_QUIZ_GENERATOR_PORT,
  type IAiQuizGeneratorPort,
} from '@/quiz/domain/ports/out/ai-quiz-generator.port';
import {
  CreateCategoryBody,
  CreateQuizBody,
  GenerateFullQuizBody,
  GenerateQuestionsBody,
  type AuthedRequest,
} from './dto/quiz.dto';

export { OptionDto, QuestionDto, CreateQuizBody } from './dto/quiz.dto';

@Controller('quizzes')
export class QuizController {
  constructor(
    private readonly createQuizService: CreateQuizService,
    private readonly categoryService: CategoryService,
    @Inject(QUIZ_REPOSITORY)
    private readonly quizRepository: IQuizRepository,
    @Inject(AI_QUIZ_GENERATOR_PORT)
    private readonly aiQuizGenerator: IAiQuizGeneratorPort,
    private readonly generateQuizFromPdfService: GenerateQuizFromPdfService,
  ) {}

  @Get('categories')
  async getCategories(@Query('hasQuestions') hasQuestions?: string) {
    return this.categoryService.getCategories(hasQuestions === 'true');
  }

  @Post('categories')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async createCategory(@Body() body: CreateCategoryBody) {
    return this.categoryService.createCategory(body);
  }

  @Get('models')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async getModels() {
    return this.aiQuizGenerator.listAvailableModels();
  }

  @Get(':id')
  async getQuizById(@Param('id') id: string, @Req() req?: AuthedRequest) {
    const quiz = await this.quizRepository.findQuizById(id);
    if (!quiz) {
      throw new NotFoundException('Quiz no encontrado.');
    }
    const includeAnswers = await this.isPrivilegedCaller(req);
    return includeAnswers ? quiz : this.redactQuizAnswers(quiz);
  }

  @Get()
  async getQuizzes(
    @Query('categoryId') categoryId?: string,
    @Req() req?: AuthedRequest,
  ) {
    const quizzes = await this.quizRepository.findQuizzesByCategory(categoryId);
    const includeAnswers = await this.isPrivilegedCaller(req);
    return includeAnswers
      ? quizzes
      : quizzes.map((quiz) => this.redactQuizAnswers(quiz));
  }

  @Post()
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async createQuiz(@Body() body: CreateQuizBody, @Req() req: AuthedRequest) {
    const quizData = await this.buildQuizPayload(body, req);
    return this.createQuizService.execute(quizData);
  }

  @Put(':id')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async updateQuiz(
    @Param('id') id: string,
    @Body() body: CreateQuizBody,
    @Req() req: AuthedRequest,
  ) {
    const quizData = await this.buildQuizPayload(body, req);
    return this.quizRepository.updateQuiz(id, quizData);
  }

  @Delete(':id')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async deleteQuiz(@Param('id') id: string) {
    await this.quizRepository.deleteQuiz(id);
    return { success: true };
  }

  @Post('generate')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async generateQuestions(@Body() body: GenerateQuestionsBody) {
    return this.aiQuizGenerator.generateQuestions(body);
  }

  @Post('generate-full')
  @UseGuards(ClerkAuthGuard)
  @Roles('admin')
  async generateFullQuiz(@Body() body: GenerateFullQuizBody) {
    return this.aiQuizGenerator.generateFullQuiz(body);
  }

  @Post('generate-from-pdf')
  @UseGuards(PdfRateLimitGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'application/pdf') {
          return cb(
            new ConflictException('El archivo debe tener formato PDF.'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async generateFromPdf(
    @UploadedFile() file: any,
    @Body('hostId') hostId: string,
  ) {
    if (!file) {
      throw new ConflictException('No se proporcionó ningún archivo PDF.');
    }

    if (!hostId) {
      throw new ConflictException('Se requiere el ID del anfitrión (hostId).');
    }

    if (file.buffer.length < 4) {
      throw new ConflictException('El archivo está vacío o corrupto.');
    }

    const magicBytes = file.buffer.toString('hex', 0, 4);
    if (magicBytes !== '25504446') {
      throw new ConflictException(
        'Alerta de Seguridad: La firma digital no corresponde a un PDF real. Posible archivo camuflado.',
      );
    }

    return this.generateQuizFromPdfService.execute(
      file.buffer,
      file.originalname,
      hostId,
    );
  }

  private async isPrivilegedCaller(req?: AuthedRequest): Promise<boolean> {
    const headers = req?.headers;
    if (!headers) return false;

    const expectedKey = process.env.INTERNAL_API_KEY?.trim();
    const rawKey = headers['x-internal-api-key'];
    const providedKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;

    if (expectedKey && providedKey && typeof providedKey === 'string') {
      const expectedBuf = Buffer.from(expectedKey);
      const providedBuf = Buffer.from(providedKey);
      if (
        expectedBuf.length === providedBuf.length &&
        timingSafeEqual(expectedBuf, providedBuf)
      ) {
        return true;
      }
    }

    const rawAuth = headers.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (
      authHeader &&
      authHeader.startsWith('Bearer ') &&
      process.env.CLERK_SECRET_KEY
    ) {
      try {
        await verifyToken(authHeader.slice(7), {
          secretKey: process.env.CLERK_SECRET_KEY,
        });
        return true;
      } catch {
        return false;
      }
    }

    return false;
  }

  private redactQuizAnswers<T extends { questions?: any[] }>(quiz: T): T {
    if (!quiz || !Array.isArray(quiz.questions)) return quiz;
    return {
      ...quiz,
      questions: quiz.questions.map((question) => ({
        ...question,
        options: Array.isArray(question.options)
          ? question.options.map(({ isCorrect: _isCorrect, ...opt }: any) => opt)
          : [],
      })),
    };
  }

  private async buildQuizPayload(
    body: CreateQuizBody,
    req: AuthedRequest,
  ): Promise<Omit<QuizModel, 'id' | 'createdAt' | 'updatedAt'>> {
    const user = req.user;
    await this.quizRepository.ensureAuthorExists({
      id: user.id,
      email: user.email,
      name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
    });

    return {
      title: body.title,
      description: body.description,
      categoryId: body.categoryId,
      authorId: user.id,
      questions: (body.questions ?? []).map((q) => ({
        id: q.id ?? '',
        text: q.text,
        options: q.options.map((o) => ({
          id: o.id ?? '',
          text: o.text,
          isCorrect: o.isCorrect,
        })),
        timeLimit: q.timeLimit,
      })) as unknown as QuizModel['questions'],
    };
  }
}
