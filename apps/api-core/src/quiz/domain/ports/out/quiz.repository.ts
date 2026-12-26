import { QuizModel } from '@/quiz/domain/models/quiz.model';

export const QUIZ_REPOSITORY = Symbol('QUIZ_REPOSITORY');

export interface AuthorUpsertInput {
  id: string;
  email: string;
  name: string;
}

export interface IQuizRepository {
  createQuiz(quiz: Omit<QuizModel, 'id' | 'createdAt' | 'updatedAt'>): Promise<QuizModel>;
  findQuizById(id: string): Promise<QuizModel | null>;
  findAllQuizzes(): Promise<QuizModel[]>;
  findQuizzesByCategory(categoryId?: string): Promise<any[]>;
  deleteQuiz(id: string): Promise<void>;
  updateQuiz(id: string, quiz: Omit<QuizModel, 'id' | 'createdAt' | 'updatedAt'>): Promise<QuizModel>;
  ensureAuthorExists(author: AuthorUpsertInput): Promise<void>;
}
