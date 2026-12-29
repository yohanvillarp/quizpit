import { Injectable, ConflictException, Logger } from '@nestjs/common';
import type {
  AiModelInfo,
  GenerateFullQuizInput,
  GenerateQuestionsInput,
  IAiQuizGeneratorPort,
} from '@/quiz/domain/ports/out/ai-quiz-generator.port';
import { TextOptimizerService } from '@/quiz/domain/services/text-optimizer.service';

@Injectable()
export class GeminiQuizGeneratorAdapter implements IAiQuizGeneratorPort {
  private readonly logger = new Logger(GeminiQuizGeneratorAdapter.name);

  constructor(private readonly textOptimizer: TextOptimizerService) {}

  private getApiKey(): string {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new ConflictException(
        'El servidor no tiene configurada la API KEY de Gemini.',
      );
    }
    return apiKey;
  }

  private stripMarkdownFences(raw: string): string {
    if (raw.startsWith('```json')) {
      return raw.replace(/^```json\n/, '').replace(/\n```$/, '');
    }
    if (raw.startsWith('```')) {
      return raw.replace(/^```\n/, '').replace(/\n```$/, '');
    }
    return raw;
  }

  private validateModelName(model: string): string {
    const trimmed = model.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
      throw new ConflictException('Modelo de IA invalido.');
    }
    return trimmed;
  }

  private shuffleQuestionOptions(questions: any[]): void {
    questions.forEach((q: any) => {
      if (Array.isArray(q.options)) {
        for (let i = q.options.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [q.options[i], q.options[j]] = [q.options[j], q.options[i]];
        }
      }
    });
  }

  private async requestJsonFromGemini(
    prompt: string,
    selectedModel: string,
  ): Promise<string> {
    const apiKey = this.getApiKey();
    const safeModel = this.validateModelName(selectedModel);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      this.logger.error('Error de Gemini API', data);
      throw new Error(data.error?.message || 'Error desconocido');
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return this.stripMarkdownFences(rawText);
  }

  async listAvailableModels(): Promise<AiModelInfo[]> {
    const apiKey = this.getApiKey();
    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models',
        {
          headers: {
            'x-goog-api-key': apiKey,
          },
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || 'Error desconocido');
      }

      return data.models
        .filter((m: any) =>
          m.supportedGenerationMethods?.includes('generateContent'),
        )
        .map((m: any) => ({
          id: m.name.replace('models/', ''),
          name: m.displayName || m.name.replace('models/', ''),
        }));
    } catch (error) {
      this.logger.error('Error fetching Gemini models', error);
      throw new ConflictException(
        'No se pudieron obtener los modelos disponibles.',
      );
    }
  }

  async generateQuestions(input: GenerateQuestionsInput): Promise<any> {
    const count = 10;
    const selectedModel = input.model || 'gemini-flash-latest';
    const title = input.title.trim().replace(/\s+/g, ' ');
    const description = input.description.trim().replace(/\s+/g, ' ');
    const categoryName = input.categoryName.trim().replace(/\s+/g, ' ');

    const prompt = `Actúa como un experto en educación y creador de trivia.
Genera exactamente ${count} preguntas de opción múltiple.

Contexto del Cuestionario:
- Título: "${title}"
- Descripción: "${description}"
- Categoría: "${categoryName}"

Asegúrate de que las preguntas sean desafiantes, precisas y relevantes para este contexto específico.
SI Y SÓLO SI el tema es inapropiado, ilegal, o trata sobre violencia explícita o daños, devuelve una lista vacía [].
De lo contrario, devuelve un JSON Array exacto. NO DEVUELVAS NADA MÁS QUE EL JSON. NO ESCRIBAS TEXTO FUERA DEL JSON. NO USES BLOQUES DE MARKDOWN.
Cada elemento del array debe tener este formato:
{
  "text": "La pregunta",
  "timeLimit": 20,
  "maxPoints": 100,
  "options": [
    { "text": "Respuesta correcta", "isCorrect": true },
    { "text": "Incorrecta 1", "isCorrect": false },
    { "text": "Incorrecta 2", "isCorrect": false },
    { "text": "Incorrecta 3", "isCorrect": false }
  ]
}

El orden de las opciones debe ser SIEMPRE el mismo en el JSON (la correcta siempre de primera).`;

    try {
      const jsonStr =
        (await this.requestJsonFromGemini(prompt, selectedModel)) || '[]';
      const questions = JSON.parse(jsonStr);
      if (!Array.isArray(questions) || questions.length === 0) {
        return {
          error: true,
          message: 'El tema fue rechazado o no se generaron preguntas.',
        };
      }

      this.shuffleQuestionOptions(questions);
      return questions;
    } catch (error: any) {
      this.logger.error('Error con Gemini en generateQuestions', error);
      if (error.message?.includes('high demand')) {
        throw new ConflictException(
          'Los servidores de Google Gemini están saturados en este momento. Por favor, inténtalo de nuevo en unos segundos.',
        );
      }
      throw new ConflictException(
        'Hubo un error al generar las preguntas con IA.',
      );
    }
  }

  async generateFullQuiz(input: GenerateFullQuizInput): Promise<any> {
    const count = 10;
    const selectedModel = input.model || 'gemini-flash-latest';
    const categoriesListStr = input.categories
      .map((c) => `- ID: "${c.id}" (Nombre: "${c.name}")`)
      .join('\n');
    const optimizedText = input.textContext.trim().replace(/\s+/g, ' ');

    const prompt = `Actúa como un experto en educación y creador de trivia.
Lee detenidamente los siguientes apuntes/texto y crea un cuestionario completo.

APUNTES DEL USUARIO:
"""
${optimizedText}
"""

CATEGORÍAS DISPONIBLES EN LA BASE DE DATOS:
${categoriesListStr}

Deberás generar un objeto JSON con la siguiente estructura exacta. NO ESCRIBAS NINGÚN TEXTO FUERA DEL JSON NI USES BLOQUES MARKDOWN:
{
  "title": "Un título académico y descriptivo para el quiz. IMPORTANTE: El título NO debe incluir el nombre de la categoría elegida.",
  "description": "Una descripción educativa y formal de una oración sobre el contenido del cuestionario",
  "categoryId": "El ID exacto de la categoría más relevante de la lista disponible",
  "questions": [
    {
      "text": "La pregunta de opción múltiple",
      "timeLimit": 20,
      "maxPoints": 100,
      "options": [
        { "text": "Respuesta correcta", "isCorrect": true },
        { "text": "Incorrecta 1", "isCorrect": false },
        { "text": "Incorrecta 2", "isCorrect": false },
        { "text": "Incorrecta 3", "isCorrect": false }
      ]
    }
  ]
}

El array de questions debe tener exactamente ${count} preguntas.
El orden de las opciones debe ser SIEMPRE el mismo en el JSON (la correcta de primera).`;

    try {
      const jsonStr =
        (await this.requestJsonFromGemini(prompt, selectedModel)) || '{}';
      const generatedData = JSON.parse(jsonStr);

      if (
        !generatedData ||
        !Array.isArray(generatedData.questions) ||
        generatedData.questions.length === 0
      ) {
        return {
          error: true,
          message:
            'El tema fue rechazado o no se pudo procesar correctamente el texto.',
        };
      }

      this.shuffleQuestionOptions(generatedData.questions);
      return generatedData;
    } catch (error: any) {
      this.logger.error('Error con Gemini en generateFullQuiz', error);
      if (error.message?.includes('high demand')) {
        throw new ConflictException(
          'Los servidores de Google Gemini están saturados en este momento. Por favor, inténtalo de nuevo en unos segundos.',
        );
      }
      throw new ConflictException(
        'Hubo un error al extraer el cuestionario de tus apuntes.',
      );
    }
  }

  async generateFromPdfBuffer(buffer: Buffer, filename?: string): Promise<any> {
    const apiKey = this.getApiKey();
    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey });

    try {
      this.logger.debug(
        `Extrayendo texto del PDF (${filename || 'sin nombre'}) con pdfjs-dist...`,
      );

      const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';

      const uint8Array = new Uint8Array(buffer);
      const loadingTask = pdfjsLib.getDocument({
        data: uint8Array,
        useSystemFonts: true,
      });
      const pdfDocument = await loadingTask.promise;

      let pdfTextRaw = '';
      for (let i = 1; i <= pdfDocument.numPages; i++) {
        const page = await pdfDocument.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        pdfTextRaw += `\n\n--- PÁGINA ${i} ---\n${pageText}`;
      }

      const pdfText = this.textOptimizer.optimize(pdfTextRaw);
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const promptText = `Actúa como un experto en educación y creador de trivia.
Genera un MÁXIMO de 10 preguntas de opción múltiple basadas en este documento. Si el contenido del documento es corto o no da para tantas preguntas, genera solo las que consideres naturales (pueden ser 3, 5, etc.) sin forzar relleno.
Deberás generar un objeto JSON con la siguiente estructura exacta. NO ESCRIBAS NINGÚN TEXTO FUERA DEL JSON NI USES BLOQUES MARKDOWN:
{
  "title": "Un título académico y descriptivo",
  "description": "Una descripción educativa",
  "topic": "El tema principal o categoría detectada (ej. Historia, Biología, Matemáticas)",
  "questions": [
    {
      "text": "La pregunta",
      "timeLimit": 20,
      "maxPoints": 100,
      "options": [
        { "text": "Respuesta correcta", "isCorrect": true },
        { "text": "Incorrecta 1", "isCorrect": false },
        { "text": "Incorrecta 2", "isCorrect": false },
        { "text": "Incorrecta 3", "isCorrect": false }
      ]
    }
  ]
}
El orden de las opciones debe ser SIEMPRE el mismo en el JSON (la correcta de primera).`;

      const contents: any =
        pdfText.length < 50
          ? [
              {
                role: 'user',
                parts: [
                  { text: promptText },
                  {
                    inlineData: {
                      data: buffer.toString('base64'),
                      mimeType: 'application/pdf',
                    },
                  },
                ],
              },
            ]
          : promptText + `\n\nTEXTO DEL DOCUMENTO:\n${pdfText}`;

      const responseStream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          safetySettings: [
            {
              category: 'HARM_CATEGORY_HATE_SPEECH',
              threshold: 'BLOCK_LOW_AND_ABOVE',
            },
            {
              category: 'HARM_CATEGORY_HARASSMENT',
              threshold: 'BLOCK_LOW_AND_ABOVE',
            },
            {
              category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
              threshold: 'BLOCK_LOW_AND_ABOVE',
            },
            {
              category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
              threshold: 'BLOCK_LOW_AND_ABOVE',
            },
          ],
        },
      });

      let jsonStr = '';
      for await (const chunk of responseStream) {
        jsonStr += chunk.text || '';
      }

      const parsed = JSON.parse(this.stripMarkdownFences(jsonStr));
      if (parsed && Array.isArray(parsed.questions)) {
        this.shuffleQuestionOptions(parsed.questions);
      }
      return parsed;
    } catch (error: any) {
      this.logger.error('Error procesando PDF o con Gemini', error);
      throw error;
    }
  }
}
