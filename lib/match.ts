/**
 * Pure head-to-head logic for the match-detail view.
 */
import { normalizeEvents, type Game, type RawEvent } from './games';

export interface HeadToHeadSummary {
  meetings: Game[];
  homeWins: number;
  awayWins: number;
  draws: number;
}

/**
 * Normalize raw H2H events (from both "A_vs_B" and "B_vs_A" searches):
 * dedupe by id, drop the current fixture, keep only finished meetings
 * between the two named teams, newest first, capped at `limit`.
 * Wins are counted from the perspective of `homeTeam`/`awayTeam` as named
 * in the current fixture, regardless of who was home in past meetings.
 */
export function summarizeHeadToHead(
  rawEvents: RawEvent[],
  homeTeam: string,
  awayTeam: string,
  excludeEventId?: string | null,
  limit = 5,
): HeadToHeadSummary {
  const seen = new Set<string>();
  const meetings = normalizeEvents(rawEvents, '')
    .filter((g) => {
      if (excludeEventId && g.id === excludeEventId) return false;
      if (seen.has(g.id)) return false;
      seen.add(g.id);
      const teams = new Set([g.homeTeam.toLowerCase(), g.awayTeam.toLowerCase()]);
      if (!teams.has(homeTeam.toLowerCase()) || !teams.has(awayTeam.toLowerCase())) return false;
      return g.homeScore !== null && g.awayScore !== null;
    })
    .sort((a, b) => {
      const ta = a.startTime ? Date.parse(a.startTime) : 0;
      const tb = b.startTime ? Date.parse(b.startTime) : 0;
      return tb - ta;
    })
    .slice(0, limit);

  let homeWins = 0;
  let awayWins = 0;
  let draws = 0;
  for (const m of meetings) {
    if (m.homeScore === m.awayScore) {
      draws += 1;
      continue;
    }
    const winner = (m.homeScore ?? 0) > (m.awayScore ?? 0) ? m.homeTeam : m.awayTeam;
    if (winner.toLowerCase() === homeTeam.toLowerCase()) homeWins += 1;
    else awayWins += 1;
  }
  return { meetings, homeWins, awayWins, draws };
}

/** TheSportsDB searchevents query value, e.g. "Arsenal_vs_Chelsea". */
export function headToHeadQuery(homeTeam: string, awayTeam: string): string {
  return `${homeTeam.trim().replace(/\s+/g, '_')}_vs_${awayTeam.trim().replace(/\s+/g, '_')}`;
}
