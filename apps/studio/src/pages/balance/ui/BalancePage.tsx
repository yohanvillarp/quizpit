import { useEffect, useState } from 'react';
import { RefreshCw, Sliders } from 'lucide-react';
import type { AvatarDto } from '@quizpit/contracts';
import { apiClient } from '@/shared/api/apiClient';
import { AvatarBalanceCard } from '@/features/power-balancer/ui/AvatarBalanceCard';

export function BalancePage() {
  const [avatars, setAvatars] = useState<AvatarDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const loadAvatars = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get<AvatarDto[]>('/avatars');
      setAvatars(response.data);
    } catch (error) {
      console.error('Error fetching avatars for balance:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAvatars();
  }, []);

  const filtered = avatars.filter((avatar) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return (
      avatar.name.toLowerCase().includes(term) ||
      avatar.id.toLowerCase().includes(term) ||
      avatar.powerName.toLowerCase().includes(term)
    );
  });

  const activePowersCount = avatars.filter(
    (a) => (a.isEnabled ?? true) && (a.powerEnabled ?? true),
  ).length;
  const riveReadyCount = avatars.filter((a) => Boolean(a.riveUrl)).length;

  return (
    <main className="flex-grow flex flex-col items-center p-6 md:p-8 w-full">
      <div className="w-full max-w-7xl flex flex-col gap-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-4 border-dashed border-[var(--color-ink)] pb-4">
          <div className="flex items-center gap-3">
            <div className="bg-[var(--color-high-pink)] border-2 border-[var(--color-ink)] p-2.5 rounded-xl shadow-[3px_3px_0px_0px_var(--color-ink)]">
              <Sliders size={26} />
            </div>
            <div>
              <h1 className="font-headline text-3xl md:text-4xl font-black uppercase">
                LiveOps & Balance de Poderes
              </h1>
              <p className="text-sm font-body text-gray-600">
                Ajusta parametros, kill-switches y assets Rive/WebP en caliente
                para nuevas partidas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar avatar o poder..."
              className="border-2 border-[var(--color-ink)] bg-white rounded-xl px-4 py-2 text-sm font-bold focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void loadAvatars()}
              className="flex items-center gap-2 bg-white border-2 border-[var(--color-ink)] px-4 py-2 rounded-xl font-bold text-sm hover:bg-[var(--color-paper-dim)]"
            >
              <RefreshCw size={16} />
              Recargar
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border-2 border-[var(--color-ink)] rounded-xl p-4 shadow-[4px_4px_0px_0px_var(--color-ink)]">
            <span className="text-xs font-bold uppercase text-gray-500">
              Avatares Registrados
            </span>
            <p className="font-headline text-3xl font-black">
              {avatars.length}
            </p>
          </div>
          <div className="bg-white border-2 border-[var(--color-ink)] rounded-xl p-4 shadow-[4px_4px_0px_0px_var(--color-ink)]">
            <span className="text-xs font-bold uppercase text-gray-500">
              Poderes Activos
            </span>
            <p className="font-headline text-3xl font-black text-green-700">
              {activePowersCount} / {avatars.length}
            </p>
          </div>
          <div className="bg-white border-2 border-[var(--color-ink)] rounded-xl p-4 shadow-[4px_4px_0px_0px_var(--color-ink)]">
            <span className="text-xs font-bold uppercase text-gray-500">
              Assets Rive (.riv) Configurados
            </span>
            <p className="font-headline text-3xl font-black text-[var(--color-ink)]">
              {riveReadyCount} / {avatars.length}
            </p>
          </div>
        </section>

        {loading ? (
          <div className="py-16 text-center font-headline text-2xl font-bold animate-pulse">
            Cargando configuracion de balance...
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map((avatar) => (
              <AvatarBalanceCard
                key={`${avatar.id}-${avatar.balanceVersion ?? 1}`}
                avatar={avatar}
                onUpdated={(updated) => {
                  setAvatars((prev) =>
                    prev.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  );
                }}
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
