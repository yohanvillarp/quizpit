import { Injectable } from '@nestjs/common';
import {
  AuthorUpsertInput,
  IQuizRepository,
} from '@/quiz/domain/ports/out/quiz.repository';
import {
  QuizModel,
  QuestionModel,
  OptionModel,
} from '@/quiz/domain/models/quiz.model';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class PrismaQuizRepository implements IQuizRepository {
  constructor(private readonly prisma: PrismaService) {}

  async ensureAuthorExists(author: AuthorUpsertInput): Promise<void> {
    await this.prisma.user.upsert({
      where: { id: author.id },
      update: {},
      create: {
        id: author.id,
        email: author.email,
        name: author.name,
      },
    });
  }

  async createQuiz(
    quizData: Omit<QuizModel, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<QuizModel> {
    const createdQuiz = await this.prisma.quiz.create({
      data: {
        title: quizData.title,
        description: quizData.description,
        categoryId: quizData.categoryId,
        authorId: quizData.authorId,
        questions: {
          create: quizData.questions.map((q) => ({
            text: q.text,
            timeLimit: q.timeLimit || 20,
            maxPoints: q.maxPoints || 100,
            options: {
              create: q.options.map((o) => ({
                text: o.text,
                isCorrect: o.isCorrect,
              })),
            },
          })),
        },
      },
      include: {
        questions: {
          include: {
            options: true,
          },
        },
      },
    });

    return this.mapToDomain(createdQuiz);
  }

  async findQuizById(id: string): Promise<QuizModel | null> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          include: {
            options: true,
          },
        },
      },
    });

    if (!quiz) return null;
    return this.mapToDomain(quiz);
  }

  async findAllQuizzes(): Promise<QuizModel[]> {
    const quizzes = await this.prisma.quiz.findMany({
      include: {
        questions: {
          include: {
            options: true,
          },
        },
      },
    });
    return quizzes.map((q) => this.mapToDomain(q));
  }

  async findQuizzesByCategory(categoryId?: string): Promise<any[]> {
    const where = categoryId && categoryId !== 'random' ? { categoryId } : {};
    return this.prisma.quiz.findMany({
      where,
      include: {
        questions: {
          include: {
            options: true,
          },
        },
        category: true,
      },
    });
  }

  async deleteQuiz(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.option.deleteMany({
        where: { question: { quizId: id } },
      });
      await tx.question.deleteMany({
        where: { quizId: id },
      });
      await tx.quiz.delete({
        where: { id },
      });
    });
  }

  async updateQuiz(
    id: string,
    quizData: Omit<QuizModel, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<QuizModel> {
    const updatedQuiz = await this.prisma.$transaction(async (tx) => {
      await tx.option.deleteMany({
        where: { question: { quizId: id } },
      });
      await tx.question.deleteMany({
        where: { quizId: id },
      });

      return tx.quiz.update({
        where: { id },
        data: {
          title: quizData.title,
          description: quizData.description,
          categoryId: quizData.categoryId,
          questions: {
            create: quizData.questions.map((q) => ({
              text: q.text,
              timeLimit: q.timeLimit || 20,
              maxPoints: q.maxPoints || 100,
              options: {
                create: q.options.map((o) => ({
                  text: o.text,
                  isCorrect: o.isCorrect,
                })),
              },
            })),
          },
        },
        include: {
          questions: {
            include: {
              options: true,
            },
          },
        },
      });
    });

    return this.mapToDomain(updatedQuiz);
  }

  private mapToDomain(prismaQuiz: any): QuizModel {
    const questions = prismaQuiz.questions.map((q: any) => {
      const options = q.options.map(
        (o: any) => new OptionModel(o.id, o.text, o.isCorrect),
      );
      return new QuestionModel(q.id, q.text, options, q.timeLimit, q.maxPoints);
    });

    return new QuizModel(
      prismaQuiz.id,
      prismaQuiz.title,
      prismaQuiz.description,
      prismaQuiz.categoryId,
      prismaQuiz.authorId,
      questions,
      prismaQuiz.createdAt,
      prismaQuiz.updatedAt,
    );
  }
}
