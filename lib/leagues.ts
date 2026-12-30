/**
 * Tracked leagues. `id` is ESPN's league slug (eng.1, esp.1, nba) and
 * `path` is the ESPN API path segment for the league, e.g. "soccer/eng.1".
 * Adding a league is a config-only change here.
 */
export const LEAGUES = {
  soccer: [
    { id: 'eng.1', path: 'soccer/eng.1', name: 'Premier League' },
    { id: 'esp.1', path: 'soccer/esp.1', name: 'La Liga' },
  ],
  basketball: [{ id: 'nba', path: 'basketball/nba', name: 'NBA' }],
} as const;

export type SportKey = keyof typeof LEAGUES;
export type League = (typeof LEAGUES)[SportKey][number];

/** All tracked leagues across sports, for validating a league slug param. */
export const ALL_LEAGUES: readonly League[] = [...LEAGUES.soccer, ...LEAGUES.basketball];

export function isSportKey(value: string | null): value is SportKey {
  return value !== null && value in LEAGUES;
}

/** Look up a tracked league by ESPN slug ("eng.1"); null when untracked. */
export function leagueById(id: string | null): League | null {
  if (!id) return null;
  return ALL_LEAGUES.find((league) => league.id === id) ?? null;
}
