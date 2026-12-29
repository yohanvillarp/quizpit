import { lazy, Suspense, useEffect, useState } from 'react';
import { useAvatarCatalogStore } from '@/entities/avatar/model/useAvatarCatalogStore';
import { getAvatarComponent } from '@/entities/player/registry/avatarRegistry';

const LazyRiveAvatarCanvas = lazy(() => import('./RiveAvatarCanvas'));

export type AvatarRenderMode = 'thumbnail' | 'interactive';

export interface AvatarRendererProps {
  avatarId?: string;
  mode?: AvatarRenderMode;
  triggerPower?: number;
  triggerVictory?: number;
  isStunned?: boolean;
  isPressed?: boolean;
  className?: string;
  alt?: string;
}

export function AvatarRenderer({
  avatarId,
  mode = 'thumbnail',
  triggerPower,
  triggerVictory,
  isStunned = false,
  isPressed = false,
  className = 'w-full h-full',
  alt,
}: AvatarRendererProps) {
  const resolvedId = avatarId || 'fox';
  const avatar = useAvatarCatalogStore((state) => state.avatarsById[resolvedId]);
  const isLoaded = useAvatarCatalogStore((state) => state.isLoaded);
  const fetchAvatars = useAvatarCatalogStore((state) => state.fetchAvatars);

  const [riveFailed, setRiveFailed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (!isLoaded) {
      void fetchAvatars();
    }
  }, [isLoaded, fetchAvatars]);

  const fallbackVector = (
    <div className={className}>{getAvatarComponent(resolvedId)}</div>
  );

  const renderThumbnail = () => {
    if (avatar?.thumbnailUrl && !thumbFailed) {
      return (
        <img
          src={avatar.thumbnailUrl}
          alt={alt || avatar.name || resolvedId}
          loading="lazy"
          decoding="async"
          onError={() => setThumbFailed(true)}
          className={`${className} object-contain select-none`}
        />
      );
    }
    return fallbackVector;
  };

  if (mode === 'interactive' && avatar?.riveUrl && !riveFailed) {
    return (
      <Suspense fallback={renderThumbnail()}>
        <LazyRiveAvatarCanvas
          src={avatar.riveUrl}
          triggerPower={triggerPower}
          triggerVictory={triggerVictory}
          isStunned={isStunned}
          isPressed={isPressed}
          className={className}
          onLoadError={() => setRiveFailed(true)}
        />
      </Suspense>
    );
  }

  return renderThumbnail();
}
