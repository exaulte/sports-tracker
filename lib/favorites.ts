/**
 * Pure favorite-team helpers. Persistence (localStorage) lives in the
 * client hook; everything here is testable without a DOM.
 */
import type { Game } from './games';

export interface FavoriteTeam {
  id: string;
  name: string;
}

// v2: team ids switched from TheSportsDB to ESPN, so old favorites can't match.
export const FAVORITES_STORAGE_KEY = 'sports-tracker:favorites:v2';

export function isFavorite(favorites: FavoriteTeam[], teamId: string | null): boolean {
  return teamId !== null && favorites.some((f) => f.id === teamId);
}

/** Add the team if absent, remove it if present. Returns a new list. */
export function toggleFavorite(favorites: FavoriteTeam[], team: FavoriteTeam): FavoriteTeam[] {
  return isFavorite(favorites, team.id)
    ? favorites.filter((f) => f.id !== team.id)
    : [...favorites, team];
}

function involvesFavorite(game: Game, favoriteIds: Set<string>): boolean {
  return (
    (game.homeTeamId !== null && favoriteIds.has(game.homeTeamId)) ||
    (game.awayTeamId !== null && favoriteIds.has(game.awayTeamId))
  );
}

/** Games involving a favorite first; relative order otherwise preserved (stable). */
export function sortFavoritesFirst(games: Game[], favorites: FavoriteTeam[]): Game[] {
  if (favorites.length === 0) return [...games];
  const ids = new Set(favorites.map((f) => f.id));
  const pinned: Game[] = [];
  const rest: Game[] = [];
  for (const game of games) {
    (involvesFavorite(game, ids) ? pinned : rest).push(game);
  }
  return [...pinned, ...rest];
}

export function filterFavoriteGames(games: Game[], favorites: FavoriteTeam[]): Game[] {
  const ids = new Set(favorites.map((f) => f.id));
  return games.filter((game) => involvesFavorite(game, ids));
}

/** Tolerant parse of the stored JSON; anything malformed becomes []. */
export function parseFavorites(json: string | null): FavoriteTeam[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: FavoriteTeam[] = [];
    for (const item of parsed) {
      if (
        item !== null &&
        typeof item === 'object' &&
        typeof (item as FavoriteTeam).id === 'string' &&
        typeof (item as FavoriteTeam).name === 'string' &&
        !seen.has((item as FavoriteTeam).id)
      ) {
        seen.add((item as FavoriteTeam).id);
        out.push({ id: (item as FavoriteTeam).id, name: (item as FavoriteTeam).name });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeFavorites(favorites: FavoriteTeam[]): string {
  return JSON.stringify(favorites);
}
