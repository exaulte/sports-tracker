/**
 * Feed fallback chain for one league.
 *
 * Live scores (livescore.php) appear to be premium-only on TheSportsDB's
 * free/demo key — in production every league failed there and the app
 * showed nothing. So: live -> upcoming -> recent results, and a league is
 * only "failed" when every source throws or returns nothing usable.
 */
import type { RawEvent } from './games';

export type FeedSource = 'live' | 'upcoming' | 'recent';

export interface LeagueFeedResult {
  raw: RawEvent[];
  source: FeedSource;
}

export interface LeagueFeedFetchers {
  live: () => Promise<RawEvent[]>;
  upcoming: () => Promise<RawEvent[]>;
  recent: () => Promise<RawEvent[]>;
}

export async function fetchLeagueWithFallback(
  fetchers: LeagueFeedFetchers,
): Promise<LeagueFeedResult> {
  const attempts: Array<[FeedSource, () => Promise<RawEvent[]>]> = [
    ['live', fetchers.live],
    ['upcoming', fetchers.upcoming],
    ['recent', fetchers.recent],
  ];
  let lastError: unknown = null;
  for (const [source, fetchSource] of attempts) {
    try {
      const raw = await fetchSource();
      if (raw.length > 0) return { raw, source };
      // Empty is not success: fall through to the next source. Remember
      // it as a soft failure in case every source comes back empty.
      lastError = new Error(`${source} feed returned no events`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All feed sources failed');
}
