import { Copy, Check, Share2 } from 'lucide-react';
import { RoleGuard } from '@/shared/lib/rbac/RoleGuard';
import { SoundButton } from '@/shared/ui/SoundButton';

interface LobbyHeaderCardProps {
  code?: string;
  copied: boolean;
  categoryName: string;
  quizDescription?: string;
  onCopy: () => void;
  onWhatsAppShare: () => void;
}

export function LobbyHeaderCard({
  code,
  copied,
  categoryName,
  quizDescription,
  onCopy,
  onWhatsAppShare,
}: LobbyHeaderCardProps) {
  return (
    <>
      <header className="flex flex-col items-center gap-2 sm:gap-3 bg-white border-4 border-[var(--color-ink)] rounded-3xl p-5 sm:p-6 md:p-8 shadow-[6px_6px_0px_0px_var(--color-ink)] sm:shadow-[8px_8px_0px_0px_var(--color-ink)] mt-10 sm:mt-0">
        <span className="font-body font-bold text-gray-500 uppercase tracking-widest text-xs sm:text-sm">
          Código de Sala
        </span>
        <h1 className="font-display text-4xl sm:text-6xl md:text-7xl tracking-[0.15em] font-black text-[var(--color-ink)] py-1">
          {code}
        </h1>

        <RoleGuard
          allowedRoles={['host']}
          fallback={
            <p className="font-body text-gray-400 text-xs sm:text-sm text-center -mt-1">
              Esperando al Host...
            </p>
          }
        >
          <p className="font-body text-gray-400 text-xs sm:text-sm text-center -mt-1">
            Entra en{' '}
            <span className="font-bold text-gray-500">
              {window.location.origin}
            </span>{' '}
            y usa este código
          </p>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-center">
            <SoundButton
              clickSound="click"
              onClick={onCopy}
              className="flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border-3 border-[var(--color-ink)] rounded-xl hover:bg-[var(--color-paper-dim)] transition-all font-headline font-bold text-sm sm:text-base"
              style={{ borderWidth: '3px' }}
              title="Copiar Enlace"
            >
              {copied ? (
                <Check size={20} className="text-green-600 sm:!w-5 sm:!h-5" />
              ) : (
                <Copy size={20} className="sm:!w-5 sm:!h-5" />
              )}
              <span>{copied ? '¡Copiado!' : 'Copiar Enlace'}</span>
            </SoundButton>
            <SoundButton
              clickSound="click"
              onClick={onWhatsAppShare}
              className="flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border-3 rounded-xl bg-[#25D366] text-white hover:bg-[#20bd5a] transition-all font-headline font-bold text-sm sm:text-base"
              style={{ borderWidth: '3px', borderColor: 'var(--color-ink)' }}
              title="Compartir por WhatsApp"
            >
              <Share2 size={20} className="sm:!w-5 sm:!h-5" />
              <span>WhatsApp</span>
            </SoundButton>
          </div>
        </RoleGuard>
      </header>

      <div className="text-center flex flex-col items-center gap-2">
        <span className="font-headline font-bold text-[var(--color-ink)] uppercase tracking-widest text-sm sm:text-lg bg-[var(--color-paper)] px-4 sm:px-6 py-1.5 sm:py-2 rounded-xl border-4 border-[var(--color-ink)] shadow-[4px_4px_0px_0px_var(--color-high-yellow)] inline-flex flex-wrap items-center gap-1 sm:gap-2 justify-center">
          <span>Tema:</span>{' '}
          <span className="text-[var(--color-ink)] bg-[var(--color-high-pink)] font-black px-2 sm:px-3 py-0.5 sm:py-1 rounded-md border-2 border-[var(--color-ink)] shadow-[2px_2px_0px_0px_var(--color-ink)]">
            {categoryName || 'Trivia'}
          </span>
        </span>
        {quizDescription && (
          <p className="max-w-md font-body text-[var(--color-ink-offset)] text-sm sm:text-base bg-white/60 p-3 rounded-lg border-2 border-[var(--color-ink)] shadow-[2px_2px_0px_0px_var(--color-ink)]">
            {quizDescription}
          </p>
        )}
      </div>
    </>
  );
}
