import type { ChangeEvent } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';

interface AiModelOption {
  id: string;
  name: string;
}

interface NotesGeneratorModalProps {
  notesText: string;
  aiModel: string;
  availableModels: AiModelOption[];
  isGenerating: boolean;
  isExtractingPdf: boolean;
  onNotesChange: (text: string) => void;
  onModelChange: (model: string) => void;
  onFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onGenerate: () => void;
  onClose: () => void;
}

export function NotesGeneratorModal({
  notesText,
  aiModel,
  availableModels,
  isGenerating,
  isExtractingPdf,
  onNotesChange,
  onModelChange,
  onFileUpload,
  onGenerate,
  onClose,
}: NotesGeneratorModalProps) {
  return (
    <div className="fixed inset-0 bg-[var(--color-ink)]/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white border-4 border-[var(--color-ink)] rounded-2xl w-full max-w-2xl shadow-[12px_12px_0px_0px_var(--color-ink)] flex flex-col overflow-hidden max-h-[90vh]">
        <header className="bg-purple-200 border-b-4 border-[var(--color-ink)] p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <BookOpen size={28} className="text-[var(--color-ink)]" />
            <h2 className="font-headline font-black text-2xl uppercase">
              Generación desde Apuntes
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
        <div className="p-6 flex flex-col gap-4 overflow-y-auto">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-purple-50 p-4 rounded-xl border-2 border-purple-200">
            <p className="font-body text-md font-medium text-gray-800">
              Pega tu texto, o sube un archivo <b>PDF</b> para extraer sus
              apuntes automáticamente (Max 5MB, 20 páginas).
            </p>
            <label
              className={`flex-shrink-0 flex items-center justify-center gap-2 border-2 border-[var(--color-ink)] px-4 py-2 rounded-xl font-headline font-bold cursor-pointer transition-all ${
                isGenerating || isExtractingPdf
                  ? 'opacity-50 cursor-not-allowed bg-gray-200'
                  : 'bg-white hover:bg-purple-100'
              }`}
            >
              <BookOpen size={20} />
              {isExtractingPdf ? 'Leyendo PDF...' : 'Subir PDF'}
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={onFileUpload}
                disabled={isGenerating || isExtractingPdf}
              />
            </label>
          </div>

          <textarea
            value={notesText}
            onChange={(e) => onNotesChange(e.target.value)}
            disabled={isGenerating}
            placeholder="Ejemplo: La Revolución Francesa fue un conflicto social y político... (mínimo 50 caracteres)"
            className="w-full border-2 border-[var(--color-ink)] p-4 rounded-xl focus:outline-none focus:ring-4 ring-[var(--color-high-yellow)] font-body text-md resize-y min-h-[200px]"
          />

          <div className="w-full flex flex-col sm:flex-row gap-4 mt-2">
            <div className="flex-1 flex flex-col gap-1">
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
              disabled={isGenerating || notesText.length < 50}
              className="flex-1 flex items-center justify-center gap-2 bg-purple-300 border-4 border-[var(--color-ink)] py-3 rounded-xl font-headline font-black text-xl hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_0px_var(--color-ink)] transition-all disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none mt-auto"
            >
              {isGenerating ? (
                <span className="animate-pulse">Procesando Texto...</span>
              ) : (
                <>
                  <Sparkles size={20} /> Generar Quiz Completo
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
