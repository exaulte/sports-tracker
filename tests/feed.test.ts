import { describe, expect, it, vi } from 'vitest';
import { fetchLeagueWithFallback } from '../lib/feed';
import type { RawEvent } from '../lib/games';

const ev = (id: string): RawEvent => ({ idEvent: id, strHomeTeam: 'A', strAwayTeam: 'B' });
const ok = (events: RawEvent[]) => vi.fn(async () => events);
const fail = (msg: string) =>
  vi.fn(async (): Promise<RawEvent[]> => {
    throw new Error(msg);
  });

describe('fetchLeagueWithFallback', () => {
  it('uses live when it returns events and stops there', async () => {
    const upcoming = ok([ev('u')]);
    const result = await fetchLeagueWithFallback({
      live: ok([ev('l')]),
      upcoming,
      recent: ok([ev('r')]),
    });
    expect(result.source).toBe('live');
    expect(result.raw[0].idEvent).toBe('l');
    expect(upcoming).not.toHaveBeenCalled();
  });

  it('falls through to upcoming when live throws (premium-only endpoint)', async () => {
    const result = await fetchLeagueWithFallback({
      live: fail('HTTP 403'),
      upcoming: ok([ev('u')]),
      recent: ok([ev('r')]),
    });
    expect(result.source).toBe('upcoming');
  });

  it('falls through empty live and empty upcoming to recent results', async () => {
    const result = await fetchLeagueWithFallback({
      live: ok([]),
      upcoming: ok([]),
      recent: ok([ev('r')]),
    });
    expect(result.source).toBe('recent');
    expect(result.raw).toHaveLength(1);
  });

  it('throws only when every source fails or is empty', async () => {
    await expect(
      fetchLeagueWithFallback({ live: fail('a'), upcoming: fail('b'), recent: fail('c') }),
    ).rejects.toThrow('c');
    await expect(
      fetchLeagueWithFallback({ live: ok([]), upcoming: ok([]), recent: ok([]) }),
    ).rejects.toThrow(/no events/);
  });
});
