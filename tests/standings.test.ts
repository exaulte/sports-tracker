import { describe, expect, it } from 'vitest';
import {
  normalizeStandings,
  parseForm,
  seasonForSport,
  zoneForPosition,
  type RawStandingEntry,
} from '../lib/standings';

describe('seasonForSport', () => {
  it('soccer season starts in August', () => {
    expect(seasonForSport('soccer', new Date(2026, 11, 30))).toBe('2026-2027');
    expect(seasonForSport('soccer', new Date(2026, 6, 31))).toBe('2025-2026');
  });
  it('NBA season starts in October', () => {
    expect(seasonForSport('basketball', new Date(2026, 11, 30))).toBe('2026-2027');
    expect(seasonForSport('basketball', new Date(2026, 8, 30))).toBe('2025-2026');
  });
});

describe('parseForm', () => {
  it('parses W/D/L strings, last five only, [] for junk', () => {
    expect(parseForm('WWDLW')).toEqual(['W', 'W', 'D', 'L', 'W']);
    expect(parseForm('LLWWDLW')).toEqual(['W', 'W', 'D', 'L', 'W']);
    expect(parseForm(null)).toEqual([]);
    expect(parseForm('---')).toEqual([]);
  });
});

const stat = (name: string, value: number) => ({ name, value, displayValue: String(value) });

// Trimmed from a real ESPN standings payload (2026-12-30): Arsenal top.
const arsenal: RawStandingEntry = {
  team: {
    id: '359',
    displayName: 'Arsenal',
    logos: [{ href: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' }],
  },
  note: { description: 'Champions League', rank: 1 },
  stats: [
    stat('gamesPlayed', 18),
    stat('wins', 12),
    stat('ties', 5),
    stat('losses', 1),
    stat('pointsFor', 31),
    stat('pointsAgainst', 16),
    stat('pointDifferential', 15),
    stat('points', 41),
    stat('rank', 1),
  ],
};

const city: RawStandingEntry = {
  team: { id: '382', displayName: 'Manchester City', logos: [] },
  stats: [
    stat('gamesPlayed', 18),
    stat('wins', 10),
    stat('ties', 5),
    stat('losses', 3),
    stat('pointsFor', 34),
    stat('pointsAgainst', 22),
    stat('pointDifferential', 12),
    stat('points', 35),
    stat('rank', 2),
  ],
};

describe('normalizeStandings (ESPN soccer)', () => {
  it('maps stats by name, sorts by rank, drops teamless rows', () => {
    const table = normalizeStandings(
      [city, arsenal, { team: null, stats: [] }],
      'Premier League',
      'eng.1',
      '2026-27 English Premier League',
    );
    expect(table.rows.map((r) => r.team)).toEqual(['Arsenal', 'Manchester City']);
    expect(table.rows[0]).toMatchObject({
      position: 1,
      teamId: '359',
      played: 18,
      wins: 12,
      draws: 5,
      losses: 1,
      goalsFor: 31,
      goalsAgainst: 16,
      goalDifference: 15,
      points: 41,
      form: [], // ESPN standings carry no form; never invented
    });
    expect(table.rows[0].badge).toContain('359.png');
    expect(table.rows[0].winPct).toBeCloseTo(12 / 13);
  });
});

describe('normalizeStandings (ESPN NBA conference)', () => {
  // Trimmed real entry: Milwaukee, playoffSeed 15, winPercent stat present,
  // and a misleading negative "points" stat that must not surface.
  const bucks: RawStandingEntry = {
    team: { id: '15', displayName: 'Milwaukee Bucks', logos: [{ href: 'https://a.espncdn.com/i/teamlogos/nba/500/mil.png' }] },
    stats: [
      stat('wins', 5),
      stat('losses', 29),
      stat('winPercent', 0.14705883),
      stat('playoffSeed', 15),
      stat('points', -12),
      stat('pointsFor', 3690),
      stat('pointsAgainst', 4065),
      stat('pointDifferential', -375),
    ],
  };
  const nets: RawStandingEntry = {
    team: { id: '17', displayName: 'Brooklyn Nets', logos: [] },
    stats: [stat('wins', 12), stat('losses', 21), stat('winPercent', 0.36363637), stat('playoffSeed', 13)],
  };

  it('sorts by playoffSeed, uses winPercent, hides non-soccer points', () => {
    const table = normalizeStandings([bucks, nets], 'NBA — Eastern Conference', 'nba', '2026-27');
    expect(table.rows.map((r) => r.team)).toEqual(['Brooklyn Nets', 'Milwaukee Bucks']);
    expect(table.rows[1].position).toBe(15);
    expect(table.rows[1].played).toBe(34); // derived wins+losses
    expect(table.rows[1].points).toBeNull();
    expect(table.rows[1].draws).toBeNull();
    expect(table.rows[1].winPct).toBeCloseTo(0.14705883);
  });
});

describe('zoneForPosition', () => {
  it('marks top 4 and bottom 3 in a 20-team soccer table', () => {
    expect(zoneForPosition('soccer', 4, 20)).toBe('champions');
    expect(zoneForPosition('soccer', 5, 20)).toBeNull();
    expect(zoneForPosition('soccer', 18, 20)).toBe('relegation');
    expect(zoneForPosition('basketball', 1, 15)).toBeNull();
    expect(zoneForPosition('soccer', 1, 6)).toBeNull();
  });
});
