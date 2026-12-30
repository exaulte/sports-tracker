/**
 * Pure standings logic: season derivation + TheSportsDB table normalization.
 * Kept free of fetch/React so it can be unit-tested directly.
 */
import type { SportKey } from './leagues';

export type FormResult = 'W' | 'D' | 'L';

export interface RawTableRow {
  intRank?: string | number | null;
  idTeam?: string | null;
  strTeam?: string | null;
  strBadge?: string | null;
  intPlayed?: string | number | null;
  intWin?: string | number | null;
  intDraw?: string | number | null;
  intLoss?: string | number | null;
  intGoalsFor?: string | number | null;
  intGoalsAgainst?: string | number | null;
  intGoalDifference?: string | number | null;
  intPoints?: string | number | null;
  strForm?: string | null;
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
  /** Last results, oldest first, max 5. Empty when the feed gives no form. */
  form: FormResult[];
}

export interface LeagueStandings {
  league: string;
  leagueId: string;
  season: string;
  rows: StandingRow[];
}

/**
 * TheSportsDB season label, e.g. "2025-2026".
 * Soccer seasons start in August; NBA seasons start in October.
 * Dates before the start month belong to the season that began last year.
 */
export function seasonForSport(sport: SportKey, date: Date = new Date()): string {
  const startMonth = sport === 'basketball' ? 9 : 7; // 0-based: Oct / Aug
  const startYear = date.getMonth() >= startMonth ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
}

function parseIntOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parse a form string like "WWDLW" (or "W W D L W") into results, oldest
 * first, keeping at most the last five. Unknown characters are dropped;
 * a missing/empty string yields [] — we never invent form.
 */
export function parseForm(value: string | null | undefined): FormResult[] {
  if (!value) return [];
  const results = value
    .toUpperCase()
    .split('')
    .filter((c): c is FormResult => c === 'W' || c === 'D' || c === 'L');
  return results.slice(-5);
}

export function normalizeStandingRow(raw: RawTableRow, fallbackPosition: number): StandingRow | null {
  if (!raw.strTeam) return null;
  const wins = parseIntOrNull(raw.intWin);
  const losses = parseIntOrNull(raw.intLoss);
  const goalsFor = parseIntOrNull(raw.intGoalsFor);
  const goalsAgainst = parseIntOrNull(raw.intGoalsAgainst);
  const gd = parseIntOrNull(raw.intGoalDifference);
  return {
    position: parseIntOrNull(raw.intRank) ?? fallbackPosition,
    teamId: raw.idTeam ? String(raw.idTeam) : null,
    team: raw.strTeam,
    badge: raw.strBadge?.trim() ? raw.strBadge.trim() : null,
    played: parseIntOrNull(raw.intPlayed),
    wins,
    draws: parseIntOrNull(raw.intDraw),
    losses,
    goalsFor,
    goalsAgainst,
    goalDifference: gd ?? (goalsFor !== null && goalsAgainst !== null ? goalsFor - goalsAgainst : null),
    points: parseIntOrNull(raw.intPoints),
    winPct:
      wins !== null && losses !== null && wins + losses > 0 ? wins / (wins + losses) : null,
    form: parseForm(raw.strForm),
  };
}

/** Normalize + order a league table. Feed rank wins; ties fall back to points/GD/GF (soccer) or win% (NBA). */
export function normalizeStandings(
  rawRows: RawTableRow[],
  league: string,
  leagueId: string,
  season: string,
): LeagueStandings {
  const rows = rawRows
    .map((raw, i) => normalizeStandingRow(raw, i + 1))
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
