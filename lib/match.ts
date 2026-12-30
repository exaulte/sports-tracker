/**
 * Pure head-to-head logic for the match-detail view.
 *
 * ESPN has no head-to-head endpoint, so history is derived from one team's
 * season schedule: finished games against the other team. That means only
 * meetings from the current season are found — the UI says so honestly.
 */
import { normalizeEvents, type Game, type RawEvent } from './games';
import type { League } from './leagues';

export interface HeadToHeadSummary {
  meetings: Game[];
  homeWins: number;
  awayWins: number;
  draws: number;
}

/**
 * From a team's schedule events, keep finished meetings between the two
 * team ids: dedupe, drop the current fixture, newest first, capped.
 * Wins counted from the current fixture's home/away perspective.
 */
export function summarizeHeadToHead(
  scheduleEvents: RawEvent[],
  league: League,
  homeTeamId: string,
  awayTeamId: string,
  excludeEventId?: string | null,
  limit = 5,
): HeadToHeadSummary {
  const seen = new Set<string>();
  const meetings = normalizeEvents(scheduleEvents, league)
    .filter((g) => {
      if (excludeEventId && g.id === excludeEventId) return false;
      if (seen.has(g.id)) return false;
      seen.add(g.id);
      const ids = new Set([g.homeTeamId, g.awayTeamId]);
      if (!ids.has(homeTeamId) || !ids.has(awayTeamId)) return false;
      return g.state === 'post' && g.homeScore !== null && g.awayScore !== null;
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
    const winnerId = (m.homeScore ?? 0) > (m.awayScore ?? 0) ? m.homeTeamId : m.awayTeamId;
    if (winnerId === homeTeamId) homeWins += 1;
    else awayWins += 1;
  }
  return { meetings, homeWins, awayWins, draws };
}
