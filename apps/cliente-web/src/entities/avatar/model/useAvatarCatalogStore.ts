import { create } from 'zustand';
import type { AvatarDto } from '@quizpit/contracts';
import { apiClient } from '@/shared/api/apiClient';

const CACHE_KEY = 'quizpit_avatar_catalog_v1';

interface AvatarCatalogState {
  avatarsById: Record<string, AvatarDto>;
  isLoaded: boolean;
  isFetching: boolean;
  fetchAvatars: () => Promise<void>;
}

function loadCachedCatalog(): Record<string, AvatarDto> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as AvatarDto[];
    if (!Array.isArray(parsed)) return {};
    return Object.fromEntries(parsed.map((item) => [item.id, item]));
  } catch {
    return {};
  }
}

export const useAvatarCatalogStore = create<AvatarCatalogState>((set, get) => ({
  avatarsById: loadCachedCatalog(),
  isLoaded: false,
  isFetching: false,

  fetchAvatars: async () => {
    if (get().isFetching) return;
    set({ isFetching: true });

    try {
      const response = await apiClient.get<AvatarDto[]>('/avatars');
      if (Array.isArray(response.data)) {
        const mapped = Object.fromEntries(
          response.data.map((avatar) => [avatar.id, avatar]),
        );
        set({ avatarsById: mapped, isLoaded: true });
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(response.data));
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch {
      // Keep cached or mock fallback silently when offline
    } finally {
      set({ isFetching: false });
    }
  },
}));
