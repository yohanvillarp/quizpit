import type { ChangeEvent } from 'react';
import { Edit3, Play } from 'lucide-react';
import type { CategoryDto } from '@quizpit/contracts';
import { RoleGuard } from '@/shared/lib/rbac/RoleGuard';
import { AVAILABLE_EMOTES } from '@/shared/config/emotes';
import { SoundButton } from '@/shared/ui/SoundButton';

interface LobbyBottomBarProps {
  playersCount: number;
  connectedPlayersCount: number;
  categories: CategoryDto[];
  isEmoteCooldown: boolean;
  isStarting: boolean;
  onEmote: (emoteId: string) => void;
  onCategoryChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  onStartGame: () => void;
}

export function LobbyBottomBar({
  playersCount,
  connectedPlayersCount,
  categories,
  isEmoteCooldown,
  isStarting,
  onEmote,
  onCategoryChange,
  onStartGame,
}: LobbyBottomBarProps) {
  const canStart = connectedPlayersCount >= 2 && !isStarting;

  return (
    <RoleGuard
      allowedRoles={['host']}
      fallback={
        playersCount > 1 ? (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-4 bg-white border-4 border-[var(--color-ink)] p-2 sm:p-3 px-3 sm:px-6 rounded-full shadow-[4px_4px_0px_0px_var(--color-ink)] sm:shadow-[6px_6px_0px_0px_var(--color-ink)] max-w-[95vw] overflow-x-auto">
            {AVAILABLE_EMOTES.map((emoji) => (
              <button
                key={emoji}
                disabled={isEmoteCooldown}
                className={`transition-all text-2xl sm:text-3xl ${
                  isEmoteCooldown
                    ? 'opacity-30 cursor-not-allowed scale-90'
                    : 'hover:scale-125 cursor-pointer'
                }`}
                onClick={() => onEmote(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null
      }
    >
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 bg-white border-4 border-[var(--color-ink)] p-2 sm:p-3 rounded-2xl shadow-[6px_6px_0px_0px_var(--color-ink)] max-w-[95vw]">
        <div className="relative flex-shrink-0">
          <select
            onChange={onCategoryChange}
            defaultValue=""
            className="appearance-none bg-[var(--color-paper-dim)] border-3 border-[var(--color-ink)] rounded-xl py-2 sm:py-2.5 pl-3 sm:pl-4 pr-8 sm:pr-9 font-headline font-bold text-sm sm:text-base hover:bg-[var(--color-paper)] focus:outline-none focus:ring-2 focus:ring-[var(--color-high-pink)] transition-all cursor-pointer"
            style={{ borderWidth: '3px' }}
          >
            <option value="" disabled>
              Cambiar Tema
            </option>
            <option value="random">Aleatorio</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 sm:px-3 text-[var(--color-ink)]">
            <Edit3
              size={16}
              strokeWidth={3}
              className="sm:!w-[18px] sm:!h-[18px]"
            />
          </div>
        </div>

        <SoundButton
          clickSound="confirm"
          onClick={onStartGame}
          disabled={!canStart}
          className={`flex items-center gap-2 py-2 sm:py-2.5 px-4 sm:px-6 border-3 rounded-xl font-display text-base sm:text-xl transition-all uppercase whitespace-nowrap flex-shrink-0 ${
            !canStart
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed border-gray-400'
              : 'bg-[var(--color-high-yellow)] text-[var(--color-ink)] border-[var(--color-ink)] shadow-[3px_3px_0px_0px_var(--color-ink)] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[4px_4px_0px_0px_var(--color-ink)]'
          }`}
          style={{ borderWidth: '3px' }}
        >
          <Play size={18} fill="currentColor" className="sm:!w-5 sm:!h-5" />{' '}
          {isStarting ? 'Iniciando...' : 'Iniciar'}
        </SoundButton>
      </div>
    </RoleGuard>
  );
}
