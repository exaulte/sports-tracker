/**
 * Pure normalization/ordering logic for TheSportsDB events.
 * Kept free of fetch/DB/React so it can be unit-tested directly.
 */

export interface RawEvent {
  idEvent?: string | null;
  idLeague?: string | null;
  idHomeTeam?: string | null;
  idAwayTeam?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  intHomeScore?: string | number | null;
  intAwayScore?: string | number | null;
  strStatus?: string | null;
  strVenue?: string | null;
  intRound?: string | number | null;
  strHomeTeamBadge?: string | null;
  strAwayTeamBadge?: string | null;
  strThumb?: string | null;
  dateEvent?: string | null;
  strTime?: string | null;
  [key: string]: unknown;
}

export interface Game {
  id: string;
  league: string;
  leagueId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  status: string | null;
  /** ISO timestamp, or null when the feed gives no usable date. */
  startTime: string | null;
  isLive: boolean;
  venue: string | null;
  round: string | null;
  homeBadge: string | null;
  awayBadge: string | null;
  thumb: string | null;
}

const FINISHED = new Set(['ft', 'aet', 'pen', 'finished', 'final', 'match finished']);
const NOT_STARTED = new Set(['', 'ns', 'not started', 'scheduled', 'postponed', 'cancelled', 'canceled']);

/** Parse a score that may arrive as string, number, null, or junk. */
export function parseScore(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** A game is live when it has a status that is neither finished nor not-started. */
export function isLiveStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  const s = status.trim().toLowerCase();
  if (FINISHED.has(s) || NOT_STARTED.has(s)) return false;
  // Half/quarter/clock statuses: "1H", "2H", "HT", "Q3", "45'", "67" ...
  return true;
}

export function parseStartTime(dateEvent?: string | null, strTime?: string | null): string | null {
  if (!dateEvent) return null;
  const time = strTime && /^\d{2}:\d{2}/.test(strTime) ? strTime : '00:00:00';
  const d = new Date(`${dateEvent}T${time}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Normalize one raw event; returns null for events missing identity/teams. */
export function normalizeEvent(raw: RawEvent, leagueName: string): Game | null {
  if (!raw.idEvent || !raw.strHomeTeam || !raw.strAwayTeam) return null;
  const status = raw.strStatus?.trim() ? raw.strStatus.trim() : null;
  return {
    id: String(raw.idEvent),
    league: leagueName,
    leagueId: raw.idLeague ? String(raw.idLeague) : null,
    homeTeamId: raw.idHomeTeam ? String(raw.idHomeTeam) : null,
    awayTeamId: raw.idAwayTeam ? String(raw.idAwayTeam) : null,
    homeTeam: raw.strHomeTeam,
    awayTeam: raw.strAwayTeam,
    homeScore: parseScore(raw.intHomeScore),
    awayScore: parseScore(raw.intAwayScore),
    status,
    startTime: parseStartTime(raw.dateEvent, raw.strTime),
    isLive: isLiveStatus(status),
    venue: raw.strVenue?.trim() ? raw.strVenue.trim() : null,
    round:
      raw.intRound === null || raw.intRound === undefined || raw.intRound === ''
        ? null
        : String(raw.intRound),
    homeBadge: raw.strHomeTeamBadge?.trim() ? raw.strHomeTeamBadge.trim() : null,
    awayBadge: raw.strAwayTeamBadge?.trim() ? raw.strAwayTeamBadge.trim() : null,
    thumb: raw.strThumb?.trim() ? raw.strThumb.trim() : null,
  };
}

export function normalizeEvents(rawEvents: RawEvent[], leagueName: string): Game[] {
  const games: Game[] = [];
  for (const raw of rawEvents) {
    const game = normalizeEvent(raw, leagueName);
    if (game) games.push(game);
  }
  return games;
}

/** Dedupe by id, keeping the first occurrence (live feed wins over upcoming). */
export function dedupeGames(games: Game[]): Game[] {
  const seen = new Set<string>();
  return games.filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
}

/** Live games first, then earliest start time; unknown times last. Stable. */
export function sortGames(games: Game[]): Game[] {
  return [...games].sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    const ta = a.startTime ? Date.parse(a.startTime) : Number.POSITIVE_INFINITY;
    const tb = b.startTime ? Date.parse(b.startTime) : Number.POSITIVE_INFINITY;
    if (ta !== tb) return ta - tb;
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
export function prepareGames(games: Game[]): Game[] {
  return sortGames(dedupeGames(games));
}
