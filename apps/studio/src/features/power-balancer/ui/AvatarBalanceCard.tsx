import { useState } from 'react';
import { Save, ShieldOff, Sparkles, Zap } from 'lucide-react';
import type { AvatarDto, PowerBalanceParams } from '@quizpit/contracts';
import { apiClient } from '@/shared/api/apiClient';
import { useAlertStore } from '@/shared/store/useAlertStore';

interface AvatarBalanceCardProps {
  avatar: AvatarDto;
  onUpdated: (updated: AvatarDto) => void;
}

const PARAM_LABELS: Record<keyof PowerBalanceParams, string> = {
  stealRatio: 'Ratio de robo (0 - 1)',
  removedCount: 'Opciones eliminadas (1 - 3)',
  bonusRatio: 'Ratio bonus puntos (0 - 2)',
  bonusPoints: 'Puntos bonus fijos (0 - 5000)',
  speedThresholdMs: 'Umbral velocidad ms (1000 - 30000)',
  shareVisual: 'Compartir respuesta visual',
  silenceRounds: 'Rondas de silencio (1 - 5)',
  penaltyRatio: 'Ratio penalizacion (0 - 2)',
  burnedOptions: 'Opciones quemadas (1 - 3)',
  durationMs: 'Duracion efecto ms (500 - 15000)',
  shuffleOptions: 'Mezclar opciones rivales',
  canCloneMythic: 'Puede clonar miticos',
};

export function AvatarBalanceCard({
  avatar,
  onUpdated,
}: AvatarBalanceCardProps) {
  const { showAlert } = useAlertStore();
  const [isEnabled, setIsEnabled] = useState(avatar.isEnabled ?? true);
  const [powerEnabled, setPowerEnabled] = useState(avatar.powerEnabled ?? true);
  const [rechargeRounds, setRechargeRounds] = useState(
    avatar.rechargeRounds ?? 5,
  );
  const [riveUrl, setRiveUrl] = useState(avatar.riveUrl ?? '');
  const [thumbnailUrl, setThumbnailUrl] = useState(avatar.thumbnailUrl ?? '');
  const [powerParams, setPowerParams] = useState<PowerBalanceParams>(
    avatar.powerParams ?? {},
  );
  const [isSaving, setIsSaving] = useState(false);

  const paramEntries = Object.entries(powerParams) as Array<
    [keyof PowerBalanceParams, number | boolean | undefined]
  >;

  const handleParamChange = (
    key: keyof PowerBalanceParams,
    value: number | boolean,
  ) => {
    setPowerParams((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await apiClient.put<AvatarDto>(
        `/avatars/${avatar.id}/balance`,
        {
          isEnabled,
          powerEnabled,
          rechargeRounds: Number(rechargeRounds),
          riveUrl: riveUrl.trim() || null,
          thumbnailUrl: thumbnailUrl.trim() || null,
          powerParams,
        },
      );
      onUpdated(response.data);
      showAlert(
        `Balance de ${avatar.name} publicado (v${response.data.balanceVersion ?? 1}).`,
        'Balance actualizado',
      );
    } catch (error: unknown) {
      const errMsg =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || 'No se pudo actualizar el balance del avatar.';
      showAlert(Array.isArray(errMsg) ? errMsg.join(', ') : errMsg, 'Error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <article className="bg-white border-4 border-[var(--color-ink)] rounded-2xl p-5 shadow-[6px_6px_0px_0px_var(--color-ink)] flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-[var(--color-ink)]/30 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline font-black text-2xl uppercase">
              {avatar.name}
            </h2>
            {avatar.isMythic && (
              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--color-high-pink)] border-2 border-[var(--color-ink)]">
                <Sparkles size={12} /> Mitico
              </span>
            )}
          </div>
          <p className="text-xs font-mono text-gray-500">
            id: {avatar.id} | poder: {avatar.powerName || 'Sin poder'} | v
            {avatar.balanceVersion ?? 1}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-xs font-bold uppercase px-2.5 py-1 rounded-lg border-2 border-[var(--color-ink)] ${
            isEnabled && powerEnabled
              ? 'bg-green-200 text-green-900'
              : 'bg-red-200 text-red-900'
          }`}
        >
          {isEnabled && powerEnabled ? (
            <>
              <Zap size={13} /> Activo
            </>
          ) : (
            <>
              <ShieldOff size={13} /> Pausado
            </>
          )}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm font-bold">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-ink)]"
          />
          Avatar habilitado
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={powerEnabled}
            onChange={(e) => setPowerEnabled(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-ink)]"
          />
          Poder habilitado
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-bold uppercase">
          Rondas de recarga (1 - 20)
          <input
            type="number"
            min={1}
            max={20}
            value={rechargeRounds}
            onChange={(e) => setRechargeRounds(Number(e.target.value))}
            className="border-2 border-[var(--color-ink)] rounded-lg px-3 py-2 font-mono text-sm"
          />
        </label>

        {paramEntries.map(([key, value]) =>
          typeof value === 'boolean' ? (
            <label
              key={key}
              className="flex items-center gap-2 text-xs font-bold uppercase self-end pb-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={value}
                onChange={(e) => handleParamChange(key, e.target.checked)}
                className="w-4 h-4 accent-[var(--color-ink)]"
              />
              {PARAM_LABELS[key] || key}
            </label>
          ) : (
            <label
              key={key}
              className="flex flex-col gap-1 text-xs font-bold uppercase"
            >
              {PARAM_LABELS[key] || key}
              <input
                type="number"
                step={key.includes('Ratio') ? '0.05' : '1'}
                value={value ?? 0}
                onChange={(e) => handleParamChange(key, Number(e.target.value))}
                className="border-2 border-[var(--color-ink)] rounded-lg px-3 py-2 font-mono text-sm"
              />
            </label>
          ),
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 pt-2 border-t-2 border-dashed border-[var(--color-ink)]/20">
        <label className="flex flex-col gap-1 text-xs font-bold uppercase">
          Asset Rive (.riv URL)
          <input
            type="url"
            value={riveUrl}
            onChange={(e) => setRiveUrl(e.target.value)}
            placeholder="https://cdn.quizpit.tech/avatars/fox.riv"
            className="border-2 border-[var(--color-ink)] rounded-lg px-3 py-1.5 font-mono text-xs"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase">
          Miniatura WebP (.webp URL)
          <input
            type="url"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            placeholder="https://cdn.quizpit.tech/avatars/fox-thumb.webp"
            className="border-2 border-[var(--color-ink)] rounded-lg px-3 py-1.5 font-mono text-xs"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={isSaving}
        className="mt-auto flex items-center justify-center gap-2 bg-[var(--color-high-yellow)] border-2 border-[var(--color-ink)] rounded-xl py-2.5 px-4 font-headline font-bold uppercase shadow-[3px_3px_0px_0px_var(--color-ink)] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all disabled:opacity-50"
      >
        <Save size={18} />
        {isSaving ? 'Publicando...' : 'Publicar Balance'}
      </button>
    </article>
  );
}
