import { Injectable } from '@nestjs/common';
import type { ApiCoreQuiz } from '@/game/domain/models/api-core.dto';
import type { Question } from '@/game/domain/models/room-state.model';
import type {
  IQuizCatalogPort,
  QuizSelectionQuery,
  QuizSelectionResult,
} from '@/game/domain/ports/out/quiz-catalog.port';

@Injectable()
export class HttpQuizCatalogAdapter implements IQuizCatalogPort {
  async fetchQuestionsForRoom(
    query: QuizSelectionQuery,
  ): Promise<QuizSelectionResult> {
    const apiCoreUrl = process.env.API_CORE_URL || 'http://localhost:3000/api';
    const fetchUrl =
      query.categoryId && query.categoryId !== 'random'
        ? `${apiCoreUrl}/quizzes?categoryId=${query.categoryId}`
        : `${apiCoreUrl}/quizzes`;

    const internalApiKey = process.env.INTERNAL_API_KEY?.trim();
    const res = await fetch(
      fetchUrl,
      internalApiKey
        ? { headers: { 'x-internal-api-key': internalApiKey } }
        : undefined,
    );
    if (!res.ok) {
      throw new Error('Error al conectar con ApiCore');
    }

    const allQuizzes: ApiCoreQuiz[] = await res.json();
    let filteredQuizzes: ApiCoreQuiz[] = [];
    let roomTitle = 'Trivia Mixta Mix';
    let categoryName = 'Trivia Mixta';
    let quizDescription = '';

    if (query.quizId && query.quizId !== 'random') {
      const exactQuiz = allQuizzes.find((q) => q.id === query.quizId);
      if (!exactQuiz) {
        throw new Error('No se encontró el cuestionario específico solicitado');
      }
      filteredQuizzes = [exactQuiz];
      roomTitle = exactQuiz.title;
      categoryName = exactQuiz.category?.name || 'Categoría Libre';
      quizDescription = exactQuiz.description || '';
    } else if (!query.categoryId || query.categoryId === 'random') {
      filteredQuizzes = allQuizzes;
    } else {
      filteredQuizzes = allQuizzes.filter(
        (q) => q.categoryId === query.categoryId,
      );
      if (filteredQuizzes.length > 0) {
        categoryName = filteredQuizzes[0].category?.name || 'Categoría Libre';
        roomTitle = `${categoryName} Mix`;
      } else {
        filteredQuizzes = allQuizzes;
      }
    }

    if (filteredQuizzes.length === 0) {
      throw new Error('No hay quizzes disponibles en la base de datos');
    }

    const allQuestions: Question[] = [];
    for (const quiz of filteredQuizzes) {
      const mapped = quiz.questions.map((q) => ({
        id: q.id,
        text: q.text,
        timeLimit: q.timeLimit || 15,
        maxPoints: q.maxPoints,
        options: q.options.map((o) => ({
          id: o.id,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      }));
      allQuestions.push(...mapped);
    }

    const count =
      query.questionCount && query.questionCount > 0 ? query.questionCount : 10;
    const questions = [...allQuestions]
      .sort(() => 0.5 - Math.random())
      .slice(0, count);

    return {
      roomTitle,
      categoryName,
      quizDescription,
      questions,
    };
  }
}
