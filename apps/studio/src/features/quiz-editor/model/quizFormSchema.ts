import { z } from 'zod';

const quizOptionSchema = z.object({
  text: z.string().trim().min(1, 'Todas las opciones deben tener texto.'),
  isCorrect: z.boolean(),
});

const quizQuestionSchema = z.object({
  text: z.string().trim().min(1, 'Todas las preguntas deben tener texto.'),
  timeLimit: z.coerce
    .number()
    .int()
    .min(5, 'El tiempo limite debe ser de al menos 5 segundos.')
    .max(300, 'El tiempo limite no puede superar 300 segundos.'),
  maxPoints: z.coerce
    .number()
    .int()
    .min(10, 'El puntaje maximo debe ser de al menos 10 puntos.')
    .max(10000, 'El puntaje maximo no puede superar 10000 puntos.'),
  options: z
    .array(quizOptionSchema)
    .min(2, 'Cada pregunta debe tener al menos 2 opciones.')
    .refine(
      (options) => options.some((option) => option.isCorrect),
      'Cada pregunta debe tener al menos una respuesta correcta.',
    ),
});

export const quizFormSchema = z.object({
  title: z.string().trim().min(1, 'El titulo del quiz es obligatorio.'),
  description: z
    .string()
    .trim()
    .min(1, 'La descripcion del quiz es obligatoria.'),
  categoryId: z.string().trim().min(1, 'Debes seleccionar una categoria.'),
  questions: z
    .array(quizQuestionSchema)
    .min(1, 'El cuestionario debe tener al menos una pregunta.'),
});
