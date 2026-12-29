import React, { useEffect, useState } from 'react';
import { useGameStore } from '@/entities/game/model/useGameStore';
import { audioManager } from '@/core/audio/AudioManager';
import { getAvatarData } from '@/entities/player/registry/avatarRegistry';
import { AvatarRenderer } from '@/entities/avatar/ui/AvatarRenderer';

const powerColors: Record<string, string> = {
  fox: 'var(--color-high-pink)',
  owl: 'var(--color-ink)',
  cat: 'var(--color-high-yellow)',
  bear: '#ba1a1a',
  rabbit: 'var(--color-high-yellow)',
  dog: 'var(--color-ink-offset)',
  duck: 'var(--color-high-yellow)',
  medusa: 'var(--color-high-pink)',
};

export const PowerActivationAnim: React.FC = () => {
  const powerAnimations = useGameStore((state) => state.powerAnimations);
  const [activeAnim, setActiveAnim] = useState<{
    sourceId: string;
    avatarId: string;
    targetId?: string;
    timestamp: number;
  } | null>(null);

  const players = useGameStore((state) => state.players);

  useEffect(() => {
    const latest = powerAnimations[powerAnimations.length - 1];
    if (latest) {
      setActiveAnim(latest);
      audioManager.playAvatarPowerSound(latest.avatarId);

      const timer = setTimeout(() => {
        setActiveAnim(null);
      }, 2500);
      return () => clearTimeout(timer);
    } else {
      setActiveAnim(null);
    }
  }, [powerAnimations]);

  if (!activeAnim) return null;

  const companionData = getAvatarData(activeAnim.avatarId);
  const powerName = companionData
    ? `¡${companionData.powerName.toUpperCase()}!`
    : '¡PODER!';
  const color = powerColors[activeAnim.avatarId] || 'var(--color-ink)';

  const sourcePlayer = players.find((p) => p.deviceId === activeAnim.sourceId);
  const targetPlayer = players.find((p) => p.deviceId === activeAnim.targetId);

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center pointer-events-none overflow-hidden">
      <div
        className="absolute inset-0 opacity-20 transition-opacity duration-200"
        style={{ backgroundColor: color }}
      />

      <div className="w-full flex items-center justify-center relative will-change-transform">
        <div
          className="absolute inset-0 border-t-8 border-b-8 border-dashed opacity-45 scale-125 -rotate-12"
          style={{ borderColor: color }}
        />

        <div
          className="w-[120vw] py-8 border-y-8 border-ink shadow-[12px_12px_0px_0px_var(--color-ink)] flex items-center justify-center -rotate-6 animate-in slide-in-from-left-[100%] duration-300 ease-out will-change-transform"
          style={{ backgroundColor: color }}
        >
          <div className="flex flex-col items-center justify-center">
            {sourcePlayer && (
              <span className="text-white/90 font-body font-bold text-xl md:text-3xl uppercase tracking-widest mb-[-6px] z-10">
                {sourcePlayer.name} usó:
              </span>
            )}
            <div className="flex items-center gap-4 md:gap-8">
              <div className="w-24 h-24 md:w-40 md:h-40 scale-110">
                <AvatarRenderer
                  avatarId={activeAnim.avatarId}
                  mode="interactive"
                  triggerPower={activeAnim.timestamp}
                  className="w-full h-full"
                />
              </div>
              <h1
                className="text-white font-headline font-black text-5xl md:text-8xl italic uppercase tracking-tighter"
                style={{ WebkitTextStroke: '3px var(--color-ink)' }}
              >
                {powerName}
              </h1>
            </div>
            {targetPlayer && (
              <span className="text-white/95 font-body font-black text-2xl md:text-4xl uppercase tracking-widest mt-[-4px] z-10">
                ¡CONTRA {targetPlayer.name}!
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
