import type { RawEvent } from './games';
import type { RawTableRow } from './standings';
import { headToHeadQuery } from './match';

/** TheSportsDB free-tier key "3" is the public demo key; override via env. */
const API_KEY = process.env.SPORTS_API_KEY || '3';
const BASE_URL = `https://www.thesportsdb.com/api/v1/json/${API_KEY}`;
const TIMEOUT_MS = 8000;

async function fetchJson(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE_URL}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // Scores change often; the client polls, so don't let Next cache stale data.
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`TheSportsDB ${path} -> HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

function eventsOf(data: Record<string, unknown>): RawEvent[] {
  return Array.isArray(data.events) ? (data.events as RawEvent[]) : [];
}

export async function fetchLeagueLive(leagueId: string, sportLabel: string): Promise<RawEvent[]> {
  const data = await fetchJson(`/livescore.php?s=${encodeURIComponent(sportLabel)}`);
  return eventsOf(data).filter((e) => String(e.idLeague) === leagueId);
}

export async function fetchLeagueUpcoming(leagueId: string): Promise<RawEvent[]> {
  const data = await fetchJson(`/eventsnextleague.php?id=${encodeURIComponent(leagueId)}`);
  return eventsOf(data);
}

export interface Player {
  idPlayer: string;
  strPlayer: string;
  strPosition: string | null;
  strNationality: string | null;
}

export async function fetchPlayers(teamId: string): Promise<Player[]> {
  const data = await fetchJson(`/lookup_all_players.php?id=${encodeURIComponent(teamId)}`);
  const raw = Array.isArray(data.player) ? (data.player as Record<string, unknown>[]) : [];
  return raw
    .filter((p) => p.idPlayer && p.strPlayer)
    .map((p) => ({
      idPlayer: String(p.idPlayer),
      strPlayer: String(p.strPlayer),
      strPosition: p.strPosition ? String(p.strPosition) : null,
      strNationality: p.strNationality ? String(p.strNationality) : null,
    }));
}

export async function fetchLeaguePast(leagueId: string): Promise<RawEvent[]> {
  const data = await fetchJson(`/eventspastleague.php?id=${encodeURIComponent(leagueId)}`);
  return eventsOf(data);
}

/** League table for a season label like "2025-2026". */
export async function fetchLeagueTable(
  leagueId: string,
  season: string,
): Promise<RawTableRow[]> {
  const data = await fetchJson(
    `/lookuptable.php?l=${encodeURIComponent(leagueId)}&s=${encodeURIComponent(season)}`,
  );
  return Array.isArray(data.table) ? (data.table as RawTableRow[]) : [];
}

/**
 * Past meetings between two teams via searchevents ("A_vs_B").
 * Both orderings are queried and merged; one ordering failing is fine.
 */
export async function fetchHeadToHead(
  homeTeam: string,
  awayTeam: string,
): Promise<RawEvent[]> {
  const queries = [headToHeadQuery(homeTeam, awayTeam), headToHeadQuery(awayTeam, homeTeam)];
  const results = await Promise.allSettled(
    queries.map(async (q) => eventsOf(await fetchJson(`/searchevents.php?e=${encodeURIComponent(q)}`))),
  );
  const events: RawEvent[] = [];
  let anyOk = false;
  for (const result of results) {
    if (result.status === 'fulfilled') {
      anyOk = true;
      events.push(...result.value);
    }
  }
  if (!anyOk) throw new Error('Head-to-head lookup failed');
  return events;
}
