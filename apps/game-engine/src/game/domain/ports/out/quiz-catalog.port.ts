import type { Question } from '@/game/domain/models/room-state.model';

export const QUIZ_CATALOG_PORT = Symbol('QUIZ_CATALOG_PORT');

export interface QuizSelectionQuery {
  categoryId?: string;
  quizId?: string;
  questionCount?: number;
}

export interface QuizSelectionResult {
  roomTitle: string;
  categoryName: string;
  quizDescription: string;
  questions: Question[];
}

export interface IQuizCatalogPort {
  fetchQuestionsForRoom(query: QuizSelectionQuery): Promise<QuizSelectionResult>;
}
