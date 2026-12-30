import { describe, expect, it } from 'vitest';
import { headToHeadQuery, summarizeHeadToHead } from '../lib/match';

const meeting = (over: Record<string, unknown> = {}) => ({
  idEvent: 'm1',
  strHomeTeam: 'Arsenal',
  strAwayTeam: 'Chelsea',
  intHomeScore: '2',
  intAwayScore: '1',
  strStatus: 'FT',
  dateEvent: '2026-05-01',
  strTime: '16:30:00',
  ...over,
});

describe('headToHeadQuery', () => {
  it('builds searchevents values', () => {
    expect(headToHeadQuery('Arsenal', 'Chelsea')).toBe('Arsenal_vs_Chelsea');
    expect(headToHeadQuery('Real Madrid', 'FC Barcelona')).toBe('Real_Madrid_vs_FC_Barcelona');
  });
});

describe('summarizeHeadToHead', () => {
  it('dedupes, excludes current fixture, sorts newest first, counts wins', () => {
    const raw = [
      meeting(),
      meeting(), // duplicate from reverse-order search
      meeting({ idEvent: 'current', intHomeScore: null, intAwayScore: null, dateEvent: '2026-12-30' }),
      meeting({
        idEvent: 'm2', strHomeTeam: 'Chelsea', strAwayTeam: 'Arsenal',
        intHomeScore: '0', intAwayScore: '3', dateEvent: '2026-09-01',
      }),
      meeting({ idEvent: 'm3', intHomeScore: '1', intAwayScore: '1', dateEvent: '2025-12-01' }),
      meeting({ idEvent: 'm4', strAwayTeam: 'Liverpool', dateEvent: '2026-10-01' }), // wrong teams
      meeting({ idEvent: 'm5', intHomeScore: null, intAwayScore: null, dateEvent: '2027-01-01' }), // unplayed
    ];
    const summary = summarizeHeadToHead(raw, 'Arsenal', 'Chelsea', 'current');
    expect(summary.meetings.map((m) => m.id)).toEqual(['m2', 'm1', 'm3']);
    expect(summary.homeWins).toBe(2); // Arsenal won m1 (home) and m2 (away)
    expect(summary.awayWins).toBe(0);
    expect(summary.draws).toBe(1);
  });

  it('caps meetings at the limit and handles empty input', () => {
    const raw = Array.from({ length: 8 }, (_, i) =>
      meeting({ idEvent: `m${i}`, dateEvent: `202${i}-01-01` }),
    );
    expect(summarizeHeadToHead(raw, 'Arsenal', 'Chelsea').meetings).toHaveLength(5);
    expect(summarizeHeadToHead([], 'Arsenal', 'Chelsea')).toEqual({
      meetings: [], homeWins: 0, awayWins: 0, draws: 0,
    });
  });
});
