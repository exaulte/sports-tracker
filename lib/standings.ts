/**
 * Pure standings logic: season derivation + ESPN table normalization.
 * Kept free of fetch/React so it can be unit-tested directly.
 */
import type { SportKey } from './leagues';

export type FormResult = 'W' | 'D' | 'L';

export interface RawStandingStat {
  name?: string | null;
  value?: number | null;
  displayValue?: string | null;
  [key: string]: unknown;
}

export interface RawStandingEntry {
  team?: {
    id?: string | null;
    displayName?: string | null;
    logos?: Array<{ href?: string | null }> | null;
  } | null;
  note?: { description?: string | null; rank?: number | null } | null;
  stats?: RawStandingStat[] | null;
  [key: string]: unknown;
}

export interface StandingRow {
  position: number;
  teamId: string | null;
  team: string;
  badge: string | null;
  played: number | null;
  wins: number | null;
  draws: number | null;
  losses: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDifference: number | null;
  points: number | null;
  /** Wins / (wins+losses), 0..1 — meaningful for NBA; null when unknown. */
  winPct: number | null;
  /** Last results, oldest first, max 5. ESPN standings carry no form: []. */
  form: FormResult[];
}

export interface LeagueStandings {
  league: string;
  leagueId: string;
  season: string;
  rows: StandingRow[];
}

/**
 * Season label, e.g. "2026-2027", derived from the calendar as a fallback
 * when the feed does not name the season. Soccer seasons start in August;
 * NBA seasons start in October.
 */
export function seasonForSport(sport: SportKey, date: Date = new Date()): string {
  const startMonth = sport === 'basketball' ? 9 : 7; // 0-based: Oct / Aug
  const startYear = date.getMonth() >= startMonth ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
}

/**
 * Parse a form string like "WWDLW" into results, oldest first, keeping at
 * most the last five. Unknown characters are dropped; missing yields [].
 */
export function parseForm(value: string | null | undefined): FormResult[] {
  if (!value) return [];
  const results = value
    .toUpperCase()
    .split('')
    .filter((c): c is FormResult => c === 'W' || c === 'D' || c === 'L');
  return results.slice(-5);
}

function statMap(entry: RawStandingEntry): Map<string, number> {
  const map = new Map<string, number>();
  for (const stat of entry.stats ?? []) {
    if (stat.name && typeof stat.value === 'number' && Number.isFinite(stat.value)) {
      map.set(stat.name, stat.value);
    }
  }
  return map;
}

export function normalizeStandingEntry(
  raw: RawStandingEntry,
  fallbackPosition: number,
): StandingRow | null {
  if (!raw.team?.displayName) return null;
  const stats = statMap(raw);
  const get = (name: string): number | null => {
    const value = stats.get(name);
    return value === undefined ? null : Math.round(value);
  };
  const wins = get('wins');
  const losses = get('losses');
  const goalsFor = get('pointsFor');
  const goalsAgainst = get('pointsAgainst');
  const gd = get('pointDifferential');
  const winPercent = stats.get('winPercent');
  return {
    // Soccer tables carry `rank`; NBA conference tables carry `playoffSeed`.
    position: get('rank') ?? get('playoffSeed') ?? fallbackPosition,
    teamId: raw.team.id ? String(raw.team.id) : null,
    team: raw.team.displayName,
    badge: raw.team.logos?.[0]?.href?.trim() || null,
    played: get('gamesPlayed') ?? (wins !== null && losses !== null ? wins + losses : null),
    wins,
    draws: get('ties'),
    losses,
    goalsFor,
    goalsAgainst,
    goalDifference:
      gd ?? (goalsFor !== null && goalsAgainst !== null ? goalsFor - goalsAgainst : null),
    // ESPN's NBA "points" stat is a differential-like number, not standings
    // points; only soccer points are meaningful here. Caller distinguishes
    // via draws: soccer rows have ties, NBA rows do not.
    points: stats.has('ties') ? get('points') : null,
    winPct:
      winPercent !== undefined
        ? winPercent
        : wins !== null && losses !== null && wins + losses > 0
          ? wins / (wins + losses)
          : null,
    form: [],
  };
}

/** Normalize + order a league/conference table by feed position. */
export function normalizeStandings(
  rawEntries: RawStandingEntry[],
  league: string,
  leagueId: string,
  season: string,
): LeagueStandings {
  const rows = rawEntries
    .map((raw, i) => normalizeStandingEntry(raw, i + 1))
    .filter((r): r is StandingRow => r !== null)
    .sort((a, b) => {
      if (a.position !== b.position) return a.position - b.position;
      const byPoints = (b.points ?? -1) - (a.points ?? -1);
      if (byPoints !== 0) return byPoints;
      const byWinPct = (b.winPct ?? -1) - (a.winPct ?? -1);
      if (byWinPct !== 0) return byWinPct;
      const byGd = (b.goalDifference ?? -999) - (a.goalDifference ?? -999);
      if (byGd !== 0) return byGd;
      return (b.goalsFor ?? -1) - (a.goalsFor ?? -1);
    });
  return { league, leagueId, season, rows };
}

export type TableZone = 'champions' | 'relegation' | null;

/** Soccer zone highlighting: top 4 = Champions League places, bottom 3 = relegation. */
export function zoneForPosition(
  sport: SportKey,
  position: number,
  totalRows: number,
): TableZone {
  if (sport !== 'soccer' || totalRows < 8) return null;
  if (position <= 4) return 'champions';
  if (position > totalRows - 3) return 'relegation';
  return null;
}
