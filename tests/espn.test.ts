import { describe, expect, it } from 'vitest';
import { espnDateParam } from '../lib/espn';
import { leagueById } from '../lib/leagues';

describe('espnDateParam', () => {
  it('formats YYYYMMDD in UTC', () => {
    expect(espnDateParam(new Date('2026-12-30T23:30:00Z'))).toBe('20261230');
    expect(espnDateParam(new Date('2027-01-02T00:00:00Z'))).toBe('20270102');
  });
});

describe('leagueById', () => {
  it('resolves tracked slugs and rejects others', () => {
    expect(leagueById('eng.1')?.name).toBe('Premier League');
    expect(leagueById('nba')?.path).toBe('basketball/nba');
    expect(leagueById('4328')).toBeNull(); // old TheSportsDB id
    expect(leagueById(null)).toBeNull();
  });
});
