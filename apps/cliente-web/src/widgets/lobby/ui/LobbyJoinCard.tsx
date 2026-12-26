import type { FormEvent } from 'react';
import { Logo } from '@/shared/ui/Logo';
import { HomeButton } from '@/shared/ui/HomeButton';
import { SoundButton } from '@/shared/ui/SoundButton';

interface LobbyJoinCardProps {
  code?: string;
  playerName: string;
  onPlayerNameChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

export function LobbyJoinCard({
  code,
  playerName,
  onPlayerNameChange,
  onSubmit,
  onCancel,
}: LobbyJoinCardProps) {
  return (
    <main className="flex-grow flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 min-h-screen bg-[var(--color-ink)] w-full animate-in zoom-in duration-300">
      <HomeButton onClick={onCancel} />

      <div className="w-full max-w-md flex flex-col items-center gap-4 sm:gap-6 bg-[var(--color-paper)] p-4 sm:p-6 md:p-8 border-4 border-[var(--color-ink)] rounded-3xl shadow-[6px_6px_0px_0px_var(--color-high-yellow)] sm:shadow-[8px_8px_0px_0px_var(--color-high-yellow)] text-center relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(var(--color-ink) 1px, transparent 1px), linear-gradient(90deg, var(--color-ink) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />

        <div className="relative z-10 w-full flex flex-col items-center">
          <Logo />

          <h2 className="font-display text-2xl sm:text-3xl md:text-4xl mt-4 sm:mt-6 uppercase font-black text-[var(--color-ink)] tracking-wider">
            Entrar a Sala
          </h2>

          <div className="bg-[var(--color-paper-dim)] border-4 border-[var(--color-ink)] w-full py-3 sm:py-4 mt-2 rounded-xl shadow-[4px_4px_0px_0px_var(--color-ink)] transform -rotate-1">
            <span className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-[0.2em] text-[var(--color-ink)]">
              {code}
            </span>
          </div>

          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-3 sm:gap-4 w-full mt-4 sm:mt-6"
          >
            <input
              type="text"
              placeholder="Tu Nickname"
              required
              maxLength={15}
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              className="w-full border-4 border-[var(--color-ink)] bg-white p-3 sm:p-4 rounded-xl font-headline font-bold text-lg sm:text-2xl text-center text-[var(--color-ink)] focus:outline-none focus:ring-4 focus:ring-[var(--color-high-yellow)] placeholder:text-gray-400 shadow-[inset_0px_4px_0px_0px_rgba(0,0,0,0.05)]"
            />
            <SoundButton
              type="submit"
              clickSound="confirm"
              className="w-full py-3 sm:py-4 bg-[var(--color-high-pink)] border-4 border-[var(--color-ink)] rounded-xl font-headline font-black text-xl sm:text-2xl text-[var(--color-ink)] shadow-[4px_4px_0px_0px_var(--color-ink)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_var(--color-ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all uppercase tracking-wider"
            >
              ¡A Jugar!
            </SoundButton>
          </form>
        </div>
      </div>
    </main>
  );
}
