import { useEffect, useState, type ChangeEvent } from 'react';
import { useForm, useFieldArray, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, Plus, ArrowLeft, Sparkles, BookOpen } from 'lucide-react';
import type { CategoryDto } from '@quizpit/contracts';
import { apiClient } from '@/shared/api/apiClient';
import { useAlertStore } from '@/shared/store/useAlertStore';
import { extractPdfText } from '@/features/quiz-editor/lib/extractPdfText';
import { quizFormSchema } from '@/features/quiz-editor/model/quizFormSchema';
import {
  QuestionBlock,
  type QuizFormValues,
} from '@/features/quiz-editor/ui/QuestionBlock';
import { AiGenerateModal } from '@/features/quiz-editor/ui/AiGenerateModal';
import { NotesGeneratorModal } from '@/features/quiz-editor/ui/NotesGeneratorModal';

export function CreateQuizPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [aiModel, setAiModel] = useState('gemini-flash-latest');
  const [availableModels, setAvailableModels] = useState<
    { id: string; name: string }[]
  >([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { isDirty },
  } = useForm<QuizFormValues>({
    resolver: zodResolver(quizFormSchema),
    defaultValues: {
      title: '',
      description: '',
      categoryId: '',
      questions: [
        {
          text: '',
          timeLimit: 20,
          maxPoints: 100,
          options: [
            { text: '', isCorrect: true },
            { text: '', isCorrect: false },
          ],
        },
      ],
    },
  });

  const watchTitle = watch('title');
  const watchDescription = watch('description');
  const watchCategoryId = watch('categoryId');
  const isAiReady = Boolean(
    watchTitle?.trim() && watchDescription?.trim() && watchCategoryId,
  );

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const { showAlert } = useAlertStore();

  useEffect(() => {
    apiClient
      .get<CategoryDto[]>('/quizzes/categories')
      .then((res) => setCategories(res.data))
      .catch((err) => console.error('Error fetching categories:', err));
  }, []);

  useEffect(() => {
    if (isEditMode && id) {
      apiClient
        .get(`/quizzes/${id}`)
        .then((res) => {
          const quiz = res.data;
          reset({
            title: quiz.title,
            description: quiz.description,
            categoryId: quiz.categoryId,
            questions: quiz.questions || [],
          });
        })
        .catch((err) => {
          console.error('Error fetching quiz:', err);
          showAlert('Error al cargar el cuestionario para editar.', 'Error');
        })
        .finally(() => setIsLoading(false));
    }
  }, [id, isEditMode, reset, showAlert]);

  useEffect(() => {
    if (availableModels.length === 0) {
      apiClient
        .get('/quizzes/models')
        .then((res) => {
          if (!res.data.error) {
            setAvailableModels(res.data);
            if (
              res.data.length > 0 &&
              !res.data.find((m: any) => m.id === aiModel)
            ) {
              setAiModel(res.data[0].id);
            }
          }
        })
        .catch(console.error);
    }
  }, [availableModels.length, aiModel]);

  const {
    fields: questionFields,
    append: appendQuestion,
    remove: removeQuestion,
  } = useFieldArray({
    control,
    name: 'questions',
  });

  const handleGenerateAI = async () => {
    const { title, description, categoryId } = getValues();
    if (!title.trim() || !description.trim() || !categoryId) {
      showAlert(
        'Debes llenar el Título, Descripción y Categoría en los Detalles Básicos antes de generar.',
        'Atención',
      );
      return;
    }

    const category = categories.find((c) => c.id === categoryId);
    setIsGenerating(true);
    try {
      const res = await apiClient.post('/quizzes/generate', {
        title: title.trim(),
        description: description.trim(),
        categoryName: category?.name || 'General',
        model: aiModel,
      });

      if (res.data.error) {
        showAlert(
          res.data.message || 'No se pudieron generar las preguntas.',
          'Error',
        );
      } else {
        if (
          questionFields.length === 1 &&
          !getValues('questions.0.text')?.trim()
        ) {
          removeQuestion(0);
        }
        appendQuestion(res.data, { shouldFocus: false });
        setShowAiModal(false);
        showAlert('¡10 Preguntas generadas y añadidas con éxito!', 'Éxito');
      }
    } catch (err: any) {
      console.error(err);
      showAlert(
        err.response?.data?.message ||
          'Error al conectar con la IA. Asegúrate de tener configurada la API KEY.',
        'Error',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showAlert(
        'El archivo es demasiado grande. El límite es de 5MB.',
        'Atención',
      );
      return;
    }

    setIsExtractingPdf(true);
    try {
      const result = await extractPdfText(file, 20);
      if (result.truncated) {
        showAlert(
          `El PDF tiene ${result.totalPages} páginas. Por seguridad, solo se extrajeron las primeras 20 páginas.`,
          'Atención',
        );
      } else {
        showAlert('¡Texto extraído con éxito!', 'Éxito');
      }
      setNotesText(result.text);
    } catch (error) {
      console.error('Error leyendo PDF:', error);
      showAlert('Hubo un error al procesar el PDF.', 'Error');
    } finally {
      setIsExtractingPdf(false);
      e.target.value = '';
    }
  };

  const handleGenerateFromNotes = async () => {
    if (!notesText.trim() || notesText.length < 50) {
      showAlert(
        'Por favor, pega un texto más largo (apuntes, artículo) para que la IA tenga contexto suficiente.',
        'Atención',
      );
      return;
    }

    setIsGenerating(true);
    try {
      const res = await apiClient.post('/quizzes/generate-full', {
        textContext: notesText.trim(),
        categories: categories.map((c) => ({ id: c.id, name: c.name })),
        model: aiModel,
      });

      if (res.data.error) {
        showAlert(
          res.data.message || 'No se pudo extraer el quiz del texto.',
          'Error',
        );
      } else {
        const data = res.data;
        setValue('title', data.title);
        setValue('description', data.description);
        if (data.categoryId) setValue('categoryId', data.categoryId);

        for (let i = questionFields.length - 1; i >= 0; i--) {
          removeQuestion(i);
        }
        appendQuestion(data.questions, { shouldFocus: false });

        setShowNotesModal(false);
        setNotesText('');
        showAlert(
          '¡El Quiz completo fue generado mágicamente desde tus apuntes!',
          'Éxito',
        );
      }
    } catch (err: any) {
      console.error(err);
      showAlert(
        err.response?.data?.message ||
          'Error al conectar con la IA. Asegúrate de tener configurada la API KEY.',
        'Error',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const extractFirstErrorMessage = (
    errors: FieldErrors<QuizFormValues>,
  ): string | null => {
    const queue: unknown[] = [errors];
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current || typeof current !== 'object') continue;
      if (
        'message' in current &&
        typeof (current as { message?: unknown }).message === 'string'
      ) {
        return (current as { message: string }).message;
      }
      queue.push(...Object.values(current as Record<string, unknown>));
    }
    return null;
  };

  const onInvalid = (errors: FieldErrors<QuizFormValues>) => {
    const firstMessage =
      extractFirstErrorMessage(errors) ||
      'Por favor, revisa los campos del cuestionario antes de guardar.';
    showAlert(firstMessage, 'Atención');
  };

  const onSubmit = async (data: QuizFormValues) => {
    setIsSubmitting(true);
    try {
      if (isEditMode) {
        await apiClient.put(`/quizzes/${id}`, data);
        showAlert('¡Quiz actualizado exitosamente!', 'Éxito');
      } else {
        await apiClient.post('/quizzes', data);
        showAlert('¡Quiz creado exitosamente!', 'Éxito');
      }
      navigate('/');
    } catch (error) {
      console.error(error);
      showAlert(
        `Error al ${isEditMode ? 'actualizar' : 'crear'} el Quiz`,
        'Error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <main className="flex-grow flex items-center justify-center font-bold text-xl">
        Cargando cuestionario...
      </main>
    );
  }

  return (
    <main className="flex-grow flex flex-col items-center p-8 z-10 w-full animate-in fade-in duration-300">
      <div className="w-full max-w-5xl flex flex-col gap-6">
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 border-b-4 border-dashed border-[var(--color-ink)] pb-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 border-2 border-[var(--color-ink)] rounded-xl hover:bg-[var(--color-paper-dim)]"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="font-headline text-4xl font-black uppercase">
              {isEditMode ? 'Editar Quiz' : 'Crear Nuevo Quiz'}
            </h1>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {!isEditMode && (
              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className="w-full sm:w-auto flex items-center gap-2 bg-purple-200 border-4 border-[var(--color-ink)] px-6 py-3 rounded-xl font-headline font-bold text-xl hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_var(--color-ink)] transition-all text-purple-900"
              >
                <BookOpen size={24} />
                Generar desde Apuntes
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit(onSubmit, onInvalid)}
              disabled={isSubmitting}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--color-high-pink)] border-4 border-[var(--color-ink)] px-6 py-3 rounded-xl font-headline font-bold text-xl hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_var(--color-ink)] transition-all disabled:opacity-50"
            >
              <Save size={24} />
              {isSubmitting ? 'Guardando...' : 'Guardar Quiz'}
            </button>
          </div>
        </header>

        <form className="flex flex-col gap-8">
          <section className="bg-white border-4 border-[var(--color-ink)] rounded-2xl p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] flex flex-col gap-4">
            <h2 className="font-headline text-2xl font-bold border-b-2 border-[var(--color-ink)] pb-2 mb-2">
              1. Detalles Básicos
            </h2>

            <div className="flex flex-col gap-2">
              <label className="font-bold">Título del Cuestionario</label>
              <input
                {...register('title')}
                required
                className="border-2 border-[var(--color-ink)] p-3 rounded-xl focus:outline-none focus:ring-4 ring-[var(--color-high-yellow)] font-body text-lg"
                placeholder="Ej: Historia de la Informática"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-bold">Descripción Corta</label>
              <input
                {...register('description')}
                required
                className="border-2 border-[var(--color-ink)] p-3 rounded-xl focus:outline-none focus:ring-4 ring-[var(--color-high-yellow)] font-body text-lg"
                placeholder="Ej: Pon a prueba lo que sabes sobre el hardware retro"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-bold">Categoría</label>
              <select
                {...register('categoryId')}
                required
                className="border-2 border-[var(--color-ink)] p-3 rounded-xl focus:outline-none focus:ring-4 ring-[var(--color-high-yellow)] font-body text-lg bg-white"
              >
                <option value="">Selecciona una categoría...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="flex flex-col gap-6">
            <div className="flex justify-between items-end border-b-2 border-[var(--color-ink)] pb-2">
              <h2 className="font-headline text-3xl font-bold uppercase">
                2. Preguntas
              </h2>
              <button
                type="button"
                onClick={() => setShowAiModal(true)}
                disabled={!isAiReady || isGenerating}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-headline font-bold text-lg border-2 border-[var(--color-ink)] transition-all ${
                  isAiReady
                    ? 'bg-[var(--color-high-blue)] hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_0px_var(--color-ink)] text-[var(--color-ink)]'
                    : 'bg-gray-200 text-gray-500 opacity-60 cursor-not-allowed'
                }`}
                title={
                  !isAiReady
                    ? 'Llena los Detalles Básicos para activar la Inteligencia Artificial'
                    : 'Autocompletar 10 preguntas inteligentemente'
                }
              >
                <Sparkles size={20} />
                <span className="hidden sm:inline">Autocompletar con IA</span>
                <span className="sm:hidden">IA</span>
              </button>
            </div>

            {questionFields.map((qField, qIndex) => (
              <QuestionBlock
                key={qField.id}
                qIndex={qIndex}
                control={control}
                register={register}
                setValue={setValue}
                removeQuestion={() => removeQuestion(qIndex)}
              />
            ))}

            <div className="flex flex-col sm:flex-row justify-center mt-4 gap-4">
              <button
                type="button"
                onClick={() =>
                  appendQuestion({
                    text: '',
                    timeLimit: 20,
                    maxPoints: 100,
                    options: [
                      { text: '', isCorrect: true },
                      { text: '', isCorrect: false },
                    ],
                  })
                }
                className="flex items-center justify-center w-full max-w-sm gap-2 bg-white border-4 border-[var(--color-ink)] px-6 py-4 rounded-2xl font-headline font-bold text-xl hover:bg-[var(--color-paper-dim)] hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_0px_var(--color-ink)] transition-all"
              >
                <Plus size={24} /> Añadir Pregunta Manualmente
              </button>
            </div>
          </section>

          <section className="flex justify-end pt-8 pb-12 border-t-4 border-dashed border-[var(--color-ink)]">
            <button
              type="button"
              onClick={handleSubmit(onSubmit, onInvalid)}
              disabled={isSubmitting}
              className="flex items-center gap-2 bg-[var(--color-high-pink)] border-4 border-[var(--color-ink)] px-8 py-4 rounded-xl font-headline font-black text-2xl hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[8px_8px_0px_0px_var(--color-ink)] transition-all disabled:opacity-50 uppercase tracking-wide"
            >
              <Save size={28} />
              {isSubmitting ? 'Guardando...' : 'Terminar y Guardar Quiz'}
            </button>
          </section>
        </form>

        {showAiModal && (
          <AiGenerateModal
            quizTitle={watchTitle}
            aiModel={aiModel}
            availableModels={availableModels}
            isGenerating={isGenerating}
            onModelChange={setAiModel}
            onGenerate={handleGenerateAI}
            onClose={() => setShowAiModal(false)}
          />
        )}

        {showNotesModal && (
          <NotesGeneratorModal
            notesText={notesText}
            aiModel={aiModel}
            availableModels={availableModels}
            isGenerating={isGenerating}
            isExtractingPdf={isExtractingPdf}
            onNotesChange={setNotesText}
            onModelChange={setAiModel}
            onFileUpload={handleFileUpload}
            onGenerate={handleGenerateFromNotes}
            onClose={() => setShowNotesModal(false)}
          />
        )}
      </div>
    </main>
  );
}
