/**
 * ESPN unofficial API client (site.api.espn.com). No key required.
 * Undocumented but long-lived endpoints; every call is timeout-bounded
 * and callers degrade gracefully when a league fails.
 */
import type { RawEvent } from './games';
import type { League } from './leagues';
import type { RawStandingEntry } from './standings';

const SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports';
const V2_BASE = 'https://site.api.espn.com/apis/v2/sports';
const TIMEOUT_MS = 8000;

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // Scores change often; the client polls, so don't cache stale data.
    cache: 'no-store',
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`ESPN ${url} -> HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

function eventsOf(data: Record<string, unknown>): RawEvent[] {
  return Array.isArray(data.events) ? (data.events as RawEvent[]) : [];
}

/** YYYYMMDD in UTC, the format ESPN's `dates` scoreboard param expects. */
export function espnDateParam(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

/**
 * Scoreboard window for one league: the default scoreboard (nearest
 * matchday) plus the next `daysAhead` calendar days, so upcoming fixtures
 * show even when today has none or only finished games. Individual day
 * fetches may fail/empty without sinking the league; the league only
 * fails when every fetch fails. Range params (dates=A-B) return nothing
 * for soccer, hence one request per day.
 */
export async function fetchLeagueScoreboard(
  league: League,
  daysAhead = 3,
  now: Date = new Date(),
): Promise<RawEvent[]> {
  const urls = [`${SITE_BASE}/${league.path}/scoreboard`];
  for (let offset = 1; offset <= daysAhead; offset += 1) {
    const day = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    urls.push(`${SITE_BASE}/${league.path}/scoreboard?dates=${espnDateParam(day)}`);
  }
  const results = await Promise.allSettled(urls.map(async (url) => eventsOf(await fetchJson(url))));
  const events: RawEvent[] = [];
  let anyOk = false;
  for (const result of results) {
    if (result.status === 'fulfilled') {
      anyOk = true;
      events.push(...result.value);
    }
  }
  if (!anyOk) throw new Error(`ESPN scoreboard failed for ${league.name}`);
  return events;
}

export interface LeagueTable {
  /** Display name, e.g. "Premier League" or "NBA — Eastern Conference". */
  name: string;
  entries: RawStandingEntry[];
}

/**
 * League standings. Soccer returns one child table; NBA returns one child
 * per conference. Season label comes from the payload when present.
 */
export async function fetchLeagueStandings(
  league: League,
): Promise<{ tables: LeagueTable[]; season: string | null }> {
  const data = await fetchJson(`${V2_BASE}/${league.path}/standings`);
  const season =
    (data.season as { displayName?: string } | undefined)?.displayName?.trim() || null;
  const children = Array.isArray(data.children)
    ? (data.children as Array<Record<string, unknown>>)
    : [];
  const tables: LeagueTable[] = [];
  for (const child of children) {
    const standings = child.standings as { entries?: unknown } | undefined;
    const entries = Array.isArray(standings?.entries)
      ? (standings.entries as RawStandingEntry[])
      : [];
    if (entries.length === 0) continue;
    const childName = typeof child.name === 'string' ? child.name.trim() : '';
    // Soccer's single child is named like "2026-27 English Premier League";
    // conference children are named "Eastern Conference" etc.
    const name =
      children.length > 1 && childName ? `${league.name} — ${childName}` : league.name;
    tables.push({ name, entries });
  }
  // Some leagues expose entries at the top level instead of children.
  if (tables.length === 0) {
    const standings = data.standings as { entries?: unknown } | undefined;
    if (Array.isArray(standings?.entries) && standings.entries.length > 0) {
      tables.push({ name: league.name, entries: standings.entries as RawStandingEntry[] });
    }
  }
  if (tables.length === 0) throw new Error(`ESPN standings empty for ${league.name}`);
  return { tables, season };
}

export interface Player {
  id: string;
  name: string;
  position: string | null;
  nationality: string | null;
}

/** Team roster. ESPN team ids are league-scoped, hence the league param. */
export async function fetchPlayers(league: League, teamId: string): Promise<Player[]> {
  const data = await fetchJson(
    `${SITE_BASE}/${league.path}/teams/${encodeURIComponent(teamId)}/roster`,
  );
  const athletes = Array.isArray(data.athletes)
    ? (data.athletes as Array<Record<string, unknown>>)
    : [];
  return athletes
    .filter((a) => a.id && (a.displayName || a.fullName))
    .map((a) => ({
      id: String(a.id),
      name: String(a.displayName ?? a.fullName),
      position:
        (a.position as { displayName?: string } | undefined)?.displayName?.trim() || null,
      nationality: typeof a.citizenship === 'string' && a.citizenship ? a.citizenship : null,
    }));
}

/** One team's season schedule (used to derive head-to-head meetings). */
export async function fetchTeamSchedule(league: League, teamId: string): Promise<RawEvent[]> {
  const data = await fetchJson(
    `${SITE_BASE}/${league.path}/teams/${encodeURIComponent(teamId)}/schedule`,
  );
  return eventsOf(data);
}
