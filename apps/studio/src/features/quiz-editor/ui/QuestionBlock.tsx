import { useEffect } from 'react';
import {
  useFieldArray,
  useWatch,
  Controller,
  type Control,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';

export interface QuizFormValues {
  title: string;
  description: string;
  categoryId: string;
  questions: {
    text: string;
    timeLimit: number;
    maxPoints: number;
    options: { text: string; isCorrect: boolean }[];
  }[];
}

interface QuestionBlockProps {
  qIndex: number;
  control: Control<QuizFormValues>;
  register: UseFormRegister<QuizFormValues>;
  setValue: UseFormSetValue<QuizFormValues>;
  removeQuestion: () => void;
}

export function QuestionBlock({
  qIndex,
  control,
  register,
  setValue,
  removeQuestion,
}: QuestionBlockProps) {
  const {
    fields: optionFields,
    append: appendOption,
    remove: removeOption,
  } = useFieldArray({
    control,
    name: `questions.${qIndex}.options`,
  });

  const watchedOptions = useWatch({
    control,
    name: `questions.${qIndex}.options`,
  });

  useEffect(() => {
    const el = document.getElementById(`textarea-q-${qIndex}`);
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [qIndex]);

  return (
    <div className="bg-[var(--color-paper-dim)] border-4 border-[var(--color-ink)] rounded-2xl p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] flex flex-col gap-4 relative">
      <button
        type="button"
        onClick={removeQuestion}
        className="absolute top-4 right-4 text-red-600 hover:text-red-800 bg-white border-2 border-red-600 p-2 rounded-lg"
      >
        <Trash2 size={20} />
      </button>

      <div className="flex items-start gap-4 mb-2 pr-12">
        <span className="bg-[var(--color-ink)] text-white font-headline text-xl font-bold h-10 w-10 flex items-center justify-center rounded-lg flex-shrink-0">
          {qIndex + 1}
        </span>
        <textarea
          id={`textarea-q-${qIndex}`}
          {...register(`questions.${qIndex}.text`)}
          required
          rows={1}
          onInput={(e) => {
            const target = e.currentTarget;
            target.style.height = 'auto';
            target.style.height = `${target.scrollHeight}px`;
          }}
          className="flex-grow border-2 border-[var(--color-ink)] p-3 rounded-xl focus:outline-none focus:ring-4 ring-[var(--color-high-yellow)] font-body text-xl font-bold resize-none overflow-hidden min-h-[60px]"
          placeholder="Escribe la pregunta aquí..."
        />
      </div>

      <div className="flex gap-4 mb-4">
        <div className="flex flex-col gap-1 w-1/3">
          <label className="text-sm font-bold">Tiempo Límite (segs)</label>
          <input
            type="number"
            {...register(`questions.${qIndex}.timeLimit`, {
              valueAsNumber: true,
            })}
            className="border-2 border-[var(--color-ink)] p-2 rounded-lg"
          />
        </div>
        <div className="flex flex-col gap-1 w-1/3">
          <label className="text-sm font-bold">Puntos Base</label>
          <input
            type="number"
            {...register(`questions.${qIndex}.maxPoints`, {
              valueAsNumber: true,
            })}
            className="border-2 border-[var(--color-ink)] p-2 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border-2 border-[var(--color-ink)] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold">Opciones de Respuesta</h3>
          {optionFields.length < 4 && (
            <button
              type="button"
              onClick={() => appendOption({ text: '', isCorrect: false })}
              className="text-sm font-bold flex items-center gap-1 hover:underline"
            >
              <Plus size={16} /> Agregar Opción
            </button>
          )}
        </div>

        {optionFields.map((oField, oIndex) => (
          <div key={oField.id} className="flex items-center gap-3">
            <Controller
              control={control}
              name={`questions.${qIndex}.options.${oIndex}.isCorrect`}
              render={({ field }) => (
                <input
                  type="radio"
                  checked={field.value}
                  onChange={() => {
                    optionFields.forEach((_, idx) => {
                      setValue(
                        `questions.${qIndex}.options.${idx}.isCorrect`,
                        idx === oIndex,
                        {
                          shouldValidate: true,
                          shouldDirty: true,
                        },
                      );
                    });
                  }}
                  className="w-6 h-6 accent-[var(--color-ink)] cursor-pointer"
                  title="Marcar como respuesta correcta"
                  name={`correct-option-${qIndex}`}
                />
              )}
            />
            <input
              {...register(`questions.${qIndex}.options.${oIndex}.text`)}
              required
              className={`flex-grow border-2 p-2 rounded-lg focus:outline-none ${
                watchedOptions?.[oIndex]?.isCorrect
                  ? 'border-green-600'
                  : 'border-[var(--color-ink)]'
              }`}
              placeholder={`Opción ${oIndex + 1}`}
            />
            {optionFields.length > 2 && (
              <button
                type="button"
                onClick={() => {
                  const wasCorrect = Boolean(
                    watchedOptions?.[oIndex]?.isCorrect,
                  );
                  removeOption(oIndex);
                  if (wasCorrect) {
                    setValue(`questions.${qIndex}.options.0.isCorrect`, true, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                  }
                }}
                className="text-red-500 hover:text-red-700"
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        ))}
        <p className="text-xs text-gray-500 italic mt-2">
          Nota: Selecciona el círculo de la respuesta correcta.
        </p>
      </div>
    </div>
  );
}
