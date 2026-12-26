import { HttpQuizCatalogAdapter } from './http-quiz-catalog.adapter';

describe('HttpQuizCatalogAdapter', () => {
  let adapter: HttpQuizCatalogAdapter;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adapter = new HttpQuizCatalogAdapter();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  const sampleQuizzes = [
    {
      id: 'quiz-1',
      title: 'Historia Antigua',
      description: 'Repaso de Roma',
      categoryId: 'HISTORIA',
      category: { name: 'Historia' },
      questions: [
        {
          id: 'q1',
          text: '¿Año de caída de Roma?',
          timeLimit: 20,
          options: [
            { id: 'o1', text: '476', isCorrect: true },
            { id: 'o2', text: '1492', isCorrect: false },
          ],
        },
      ],
    },
  ];

  it('debe seleccionar un quiz específico por quizId', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue(sampleQuizzes),
    }) as any;

    const result = await adapter.fetchQuestionsForRoom({
      quizId: 'quiz-1',
      categoryId: 'HISTORIA',
      questionCount: 5,
    });

    expect(result.roomTitle).toBe('Historia Antigua');
    expect(result.categoryName).toBe('Historia');
    expect(result.quizDescription).toBe('Repaso de Roma');
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].id).toBe('q1');
  });

  it('debe lanzar error si ApiCore responde con fallo HTTP', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }) as any;

    await expect(
      adapter.fetchQuestionsForRoom({ categoryId: 'random' }),
    ).rejects.toThrow('Error al conectar con ApiCore');
  });
});
