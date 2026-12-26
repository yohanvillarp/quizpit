export const AI_QUIZ_GENERATOR_PORT = 'IAiQuizGeneratorPort';

export interface AiModelInfo {
  id: string;
  name: string;
}

export interface GenerateQuestionsInput {
  title: string;
  description: string;
  categoryName: string;
  model?: string;
}

export interface GenerateFullQuizInput {
  textContext: string;
  categories: { id: string; name: string }[];
  model?: string;
}

export interface IAiQuizGeneratorPort {
  listAvailableModels(): Promise<AiModelInfo[]>;
  generateQuestions(input: GenerateQuestionsInput): Promise<any>;
  generateFullQuiz(input: GenerateFullQuizInput): Promise<any>;
  generateFromPdfBuffer(buffer: Buffer, filename?: string): Promise<any>;
}
