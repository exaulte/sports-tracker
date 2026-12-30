'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  FAVORITES_STORAGE_KEY,
  isFavorite,
  parseFavorites,
  serializeFavorites,
  toggleFavorite,
  type FavoriteTeam,
} from '../../lib/favorites';

/**
 * Favorite teams persisted in localStorage. Starts empty (SSR-safe: no
 * window access during render) and hydrates from storage after mount.
 */
export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteTeam[]>([]);

  useEffect(() => {
    try {
      // Hydrating from localStorage is exactly the external-store sync
      // this effect exists for; it runs once after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFavorites(parseFavorites(window.localStorage.getItem(FAVORITES_STORAGE_KEY)));
    } catch {
      // Storage unavailable (private mode etc.) — favorites just don't persist.
    }
  }, []);

  const toggle = useCallback((team: FavoriteTeam) => {
    setFavorites((prev) => {
      const next = toggleFavorite(prev, team);
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, serializeFavorites(next));
      } catch {
        // Non-fatal: keep the in-memory state.
      }
      return next;
    });
  }, []);

  const has = useCallback(
    (teamId: string | null) => isFavorite(favorites, teamId),
    [favorites],
  );

  return { favorites, toggle, has };
}
