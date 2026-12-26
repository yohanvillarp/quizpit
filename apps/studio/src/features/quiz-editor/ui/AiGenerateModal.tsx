import { Bot, Sparkles, X } from 'lucide-react';

interface AiModelOption {
  id: string;
  name: string;
}

interface AiGenerateModalProps {
  quizTitle: string;
  aiModel: string;
  availableModels: AiModelOption[];
  isGenerating: boolean;
  onModelChange: (model: string) => void;
  onGenerate: () => void;
  onClose: () => void;
}

export function AiGenerateModal({
  quizTitle,
  aiModel,
  availableModels,
  isGenerating,
  onModelChange,
  onGenerate,
  onClose,
}: AiGenerateModalProps) {
  return (
    <div className="fixed inset-0 bg-[var(--color-ink)]/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white border-4 border-[var(--color-ink)] rounded-2xl w-full max-w-sm shadow-[12px_12px_0px_0px_var(--color-ink)] flex flex-col overflow-hidden">
        <header className="bg-[var(--color-high-blue)] border-b-4 border-[var(--color-ink)] p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Bot size={24} className="text-[var(--color-ink)]" />
            <h2 className="font-headline font-black text-xl uppercase">
              Asistente IA
            </h2>
          </div>
          <button
            onClick={() => !isGenerating && onClose()}
            className="hover:bg-white/50 p-1 rounded-lg transition-colors"
            disabled={isGenerating}
          >
            <X size={24} />
          </button>
        </header>
        <div className="p-6 flex flex-col gap-5 text-center">
          <p className="font-body text-md font-medium text-gray-800">
            Se generarán <strong>10 preguntas</strong> basadas en: <br />
            <span className="bg-[var(--color-paper-dim)] px-2 py-1 rounded-md border border-[var(--color-ink)] inline-block mt-2 font-bold text-sm">
              {quizTitle}
            </span>
          </p>

          <div className="w-full flex flex-col gap-1 text-left">
            <label className="font-bold text-xs text-gray-600 uppercase">
              Modelo a utilizar:
            </label>
            <select
              value={aiModel}
              onChange={(e) => onModelChange(e.target.value)}
              disabled={isGenerating || availableModels.length === 0}
              className="border-2 border-[var(--color-ink)] p-2 rounded-xl font-body text-md focus:outline-none focus:ring-2 ring-[var(--color-high-yellow)] w-full bg-white cursor-pointer"
            >
              {availableModels.length > 0 ? (
                availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              ) : (
                <option value="gemini-flash-latest">Cargando...</option>
              )}
            </select>
          </div>

          <button
            onClick={onGenerate}
            disabled={isGenerating}
            className="w-full mt-2 flex items-center justify-center gap-2 bg-[var(--color-high-yellow)] border-4 border-[var(--color-ink)] py-3 rounded-xl font-headline font-black text-lg hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_0px_var(--color-ink)] transition-all disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
          >
            {isGenerating ? (
              <span className="animate-pulse">Pensando...</span>
            ) : (
              <>
                <Sparkles size={20} /> Generar
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
