/**
 * Pure normalization/ordering logic for ESPN scoreboard events.
 * Kept free of fetch/DB/React so it can be unit-tested directly.
 */
import type { League } from './leagues';

/** ESPN status state: pre-game, in-progress, or post-game. */
export type GameState = 'pre' | 'in' | 'post';

export interface RawCompetitor {
  homeAway?: string | null;
  /** Scoreboard: string. Team schedule: { value, displayValue } object. */
  score?: string | number | { value?: number | null; displayValue?: string | null } | null;
  form?: string | null;
  team?: {
    id?: string | null;
    displayName?: string | null;
    logo?: string | null;
  } | null;
  [key: string]: unknown;
}

export interface RawEvent {
  id?: string | null;
  date?: string | null;
  competitions?: Array<{
    venue?: { fullName?: string | null } | null;
    status?: {
      displayClock?: string | null;
      period?: number | null;
      type?: {
        state?: string | null;
        completed?: boolean | null;
        description?: string | null;
        detail?: string | null;
        shortDetail?: string | null;
      } | null;
    } | null;
    competitors?: RawCompetitor[] | null;
    [key: string]: unknown;
  }> | null;
  [key: string]: unknown;
}

export interface Game {
  id: string;
  league: string;
  /** ESPN league slug, e.g. "eng.1" — used for roster/match lookups. */
  leagueId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  status: string | null;
  state: GameState;
  /** ISO timestamp, or null when the feed gives no usable date. */
  startTime: string | null;
  isLive: boolean;
  venue: string | null;
  round: string | null;
  homeBadge: string | null;
  awayBadge: string | null;
  thumb: string | null;
}

/** Parse a score that may arrive as string, number, null, or junk. */
export function parseScore(
  value: string | number | { value?: number | null } | null | undefined,
): number | null {
  if (value === null || value === undefined || value === '') return null;
  const raw = typeof value === 'object' ? value.value : value;
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function gameState(raw: RawEvent): GameState {
  const state = raw.competitions?.[0]?.status?.type?.state;
  return state === 'in' || state === 'post' ? state : 'pre';
}

/**
 * Human status label: "Scheduled" before tip/kickoff, the clock/detail
 * while live ("67'", "Q3 4:12"), "FT"/"Final" after. ESPN's pre-game
 * detail is a full date string, so it is not used as the label.
 */
export function statusLabel(raw: RawEvent): string {
  const type = raw.competitions?.[0]?.status?.type;
  const state = gameState(raw);
  if (state === 'pre') return 'Scheduled';
  const label = type?.shortDetail?.trim() || type?.detail?.trim() || type?.description?.trim();
  if (label) return label;
  return state === 'post' ? 'Final' : 'Live';
}

function competitor(raw: RawEvent, homeAway: 'home' | 'away'): RawCompetitor | null {
  const competitors = raw.competitions?.[0]?.competitors ?? [];
  return competitors.find((c) => c.homeAway === homeAway) ?? null;
}

/** Normalize one ESPN event; returns null for events missing identity/teams. */
export function normalizeEvent(raw: RawEvent, league: League): Game | null {
  const home = competitor(raw, 'home');
  const away = competitor(raw, 'away');
  if (!raw.id || !home?.team?.displayName || !away?.team?.displayName) return null;
  const state = gameState(raw);
  const start = raw.date ? new Date(raw.date) : null;
  return {
    id: String(raw.id),
    league: league.name,
    leagueId: league.id,
    homeTeamId: home.team.id ? String(home.team.id) : null,
    awayTeamId: away.team.id ? String(away.team.id) : null,
    homeTeam: home.team.displayName,
    awayTeam: away.team.displayName,
    // ESPN reports "0" for unplayed games; a scheduled game has no score.
    homeScore: state === 'pre' ? null : parseScore(home.score),
    awayScore: state === 'pre' ? null : parseScore(away.score),
    status: statusLabel(raw),
    state,
    startTime: start && !Number.isNaN(start.getTime()) ? start.toISOString() : null,
    isLive: state === 'in',
    venue: raw.competitions?.[0]?.venue?.fullName?.trim() || null,
    round: null, // ESPN scoreboard does not expose a matchweek/round number.
    homeBadge: home.team.logo?.trim() || null,
    awayBadge: away.team.logo?.trim() || null,
    thumb: null,
  };
}

export function normalizeEvents(rawEvents: RawEvent[], league: League): Game[] {
  const games: Game[] = [];
  for (const raw of rawEvents) {
    const game = normalizeEvent(raw, league);
    if (game) games.push(game);
  }
  return games;
}

/** Dedupe by id, keeping the first occurrence. */
export function dedupeGames(games: Game[]): Game[] {
  const seen = new Set<string>();
  return games.filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
}

/**
 * Live games first, then upcoming (soonest first), then finished
 * (most recent first); unknown times last. `now` is injectable for tests.
 */
export function sortGames(games: Game[], now: number = Date.now()): Game[] {
  const bucket = (g: Game): number => {
    if (g.isLive) return 0;
    if (!g.startTime) return 3;
    return Date.parse(g.startTime) >= now ? 1 : 2;
  };
  return [...games].sort((a, b) => {
    const byBucket = bucket(a) - bucket(b);
    if (byBucket !== 0) return byBucket;
    const ta = a.startTime ? Date.parse(a.startTime) : 0;
    const tb = b.startTime ? Date.parse(b.startTime) : 0;
    if (ta !== tb) return bucket(a) === 2 ? tb - ta : ta - tb;
    return a.homeTeam.localeCompare(b.homeTeam);
  });
}

export function groupByLeague(games: Game[]): Record<string, Game[]> {
  const groups: Record<string, Game[]> = {};
  for (const game of games) {
    (groups[game.league] ??= []).push(game);
  }
  return groups;
}

/** Full pipeline used by the API route: dedupe + sort. */
export function prepareGames(games: Game[], now?: number): Game[] {
  return sortGames(dedupeGames(games), now);
}
