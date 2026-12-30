import { describe, expect, it } from 'vitest';
import {
  normalizeStandings,
  parseForm,
  seasonForSport,
  zoneForPosition,
} from '../lib/standings';

describe('seasonForSport', () => {
  it('soccer season starts in August', () => {
    expect(seasonForSport('soccer', new Date(2026, 11, 30))).toBe('2026-2027'); // Dec
    expect(seasonForSport('soccer', new Date(2026, 7, 1))).toBe('2026-2027'); // Aug 1
    expect(seasonForSport('soccer', new Date(2026, 6, 31))).toBe('2025-2026'); // Jul 31
    expect(seasonForSport('soccer', new Date(2026, 0, 15))).toBe('2025-2026'); // Jan
  });
  it('NBA season starts in October', () => {
    expect(seasonForSport('basketball', new Date(2026, 11, 30))).toBe('2026-2027');
    expect(seasonForSport('basketball', new Date(2026, 9, 1))).toBe('2026-2027'); // Oct 1
    expect(seasonForSport('basketball', new Date(2026, 8, 30))).toBe('2025-2026'); // Sep 30
    expect(seasonForSport('basketball', new Date(2026, 3, 15))).toBe('2025-2026'); // Apr
  });
});

describe('parseForm', () => {
  it('parses W/D/L strings, oldest first, last five only', () => {
    expect(parseForm('WWDLW')).toEqual(['W', 'W', 'D', 'L', 'W']);
    expect(parseForm('W W D')).toEqual(['W', 'W', 'D']);
    expect(parseForm('LLWWDLW')).toEqual(['W', 'W', 'D', 'L', 'W']);
    expect(parseForm('wwd')).toEqual(['W', 'W', 'D']);
  });
  it('returns [] for missing/junk instead of inventing form', () => {
    expect(parseForm(null)).toEqual([]);
    expect(parseForm(undefined)).toEqual([]);
    expect(parseForm('')).toEqual([]);
    expect(parseForm('---')).toEqual([]);
  });
});

describe('normalizeStandings', () => {
  const rows = [
    {
      intRank: '2', idTeam: '11', strTeam: 'Chelsea', intPlayed: '18', intWin: '10',
      intDraw: '4', intLoss: '4', intGoalsFor: '30', intGoalsAgainst: '20',
      intGoalDifference: '10', intPoints: '34', strForm: 'WDWLW',
    },
    {
      intRank: '1', idTeam: '10', strTeam: 'Arsenal', intPlayed: '18', intWin: '13',
      intDraw: '3', intLoss: '2', intGoalsFor: '40', intGoalsAgainst: '15',
      intPoints: '42', strForm: null,
    },
    { intRank: '3', strTeam: null },
  ];

  it('sorts by position, computes GD/winPct, drops teamless rows', () => {
    const table = normalizeStandings(rows, 'Premier League', '4328', '2026-2027');
    expect(table.rows.map((r) => r.team)).toEqual(['Arsenal', 'Chelsea']);
    expect(table.rows[0].goalDifference).toBe(25); // derived from GF-GA
    expect(table.rows[0].points).toBe(42);
    expect(table.rows[0].form).toEqual([]);
    expect(table.rows[1].form).toEqual(['W', 'D', 'W', 'L', 'W']);
    expect(table.rows[1].winPct).toBeCloseTo(10 / 14);
  });

  it('handles NBA rows without draws/points', () => {
    const table = normalizeStandings(
      [{ intRank: '1', idTeam: '1', strTeam: 'Lakers', intPlayed: '30', intWin: '20', intLoss: '10' }],
      'NBA', '4387', '2026-2027',
    );
    expect(table.rows[0].winPct).toBeCloseTo(2 / 3);
    expect(table.rows[0].draws).toBeNull();
    expect(table.rows[0].points).toBeNull();
  });
});

describe('zoneForPosition', () => {
  it('marks top 4 and bottom 3 in a 20-team soccer table', () => {
    expect(zoneForPosition('soccer', 1, 20)).toBe('champions');
    expect(zoneForPosition('soccer', 4, 20)).toBe('champions');
    expect(zoneForPosition('soccer', 5, 20)).toBeNull();
    expect(zoneForPosition('soccer', 17, 20)).toBeNull();
    expect(zoneForPosition('soccer', 18, 20)).toBe('relegation');
    expect(zoneForPosition('soccer', 20, 20)).toBe('relegation');
  });
  it('no zones for basketball or tiny tables', () => {
    expect(zoneForPosition('basketball', 1, 30)).toBeNull();
    expect(zoneForPosition('soccer', 1, 6)).toBeNull();
  });
});
