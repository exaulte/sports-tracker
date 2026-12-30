import { describe, expect, it } from 'vitest';
import {
  dedupeGames,
  groupByLeague,
  isLiveStatus,
  normalizeEvent,
  normalizeEvents,
  parseScore,
  parseStartTime,
  prepareGames,
  sortGames,
  type Game,
} from '../lib/games';

const raw = (over: Record<string, unknown> = {}) => ({
  idEvent: '1',
  idLeague: '4328',
  idHomeTeam: '10',
  idAwayTeam: '11',
  strHomeTeam: 'Arsenal',
  strAwayTeam: 'Chelsea',
  intHomeScore: '2',
  intAwayScore: '1',
  strStatus: '2H',
  dateEvent: '2026-12-30',
  strTime: '20:00:00',
  ...over,
});

describe('parseScore', () => {
  it('parses strings and numbers', () => {
    expect(parseScore('3')).toBe(3);
    expect(parseScore(0)).toBe(0);
    expect(parseScore('0')).toBe(0);
  });
  it('returns null for missing/junk/negative', () => {
    expect(parseScore(null)).toBeNull();
    expect(parseScore(undefined)).toBeNull();
    expect(parseScore('')).toBeNull();
    expect(parseScore('abc')).toBeNull();
    expect(parseScore('-1')).toBeNull();
  });
});

describe('isLiveStatus', () => {
  it('treats in-play statuses as live', () => {
    for (const s of ['1H', '2H', 'HT', 'Q3', "67'"]) expect(isLiveStatus(s)).toBe(true);
  });
  it('treats finished/not-started/missing as not live', () => {
    for (const s of ['FT', 'AET', 'NS', 'Not Started', 'Postponed', '', null, undefined]) {
      expect(isLiveStatus(s)).toBe(false);
    }
  });
});

describe('parseStartTime', () => {
  it('builds ISO time and tolerates missing time', () => {
    expect(parseStartTime('2026-12-30', '20:00:00')).toBe('2026-12-30T20:00:00.000Z');
    expect(parseStartTime('2026-12-30', null)).toBe('2026-12-30T00:00:00.000Z');
  });
  it('returns null without a date', () => {
    expect(parseStartTime(null, '20:00:00')).toBeNull();
    expect(parseStartTime('not-a-date', null)).toBeNull();
  });
});

describe('normalizeEvent', () => {
  it('maps a full event to a typed Game', () => {
    const game = normalizeEvent(raw(), 'Premier League');
    expect(game).toMatchObject({
      id: '1',
      league: 'Premier League',
      homeTeam: 'Arsenal',
      homeScore: 2,
      awayScore: 1,
      isLive: true,
    });
  });
  it('drops events missing id or teams', () => {
    expect(normalizeEvent(raw({ idEvent: null }), 'PL')).toBeNull();
    expect(normalizeEvent(raw({ strHomeTeam: null }), 'PL')).toBeNull();
    expect(normalizeEvents([raw(), raw({ idEvent: null })], 'PL')).toHaveLength(1);
  });
  it('keeps venue/round/badges/thumb when present, nulls when absent', () => {
    const game = normalizeEvent(
      raw({
        strVenue: ' Emirates Stadium ',
        intRound: 18,
        strHomeTeamBadge: 'https://www.thesportsdb.com/images/media/team/badge/ars.png',
        strAwayTeamBadge: '',
        strThumb: null,
      }),
      'PL',
    );
    expect(game?.venue).toBe('Emirates Stadium');
    expect(game?.round).toBe('18');
    expect(game?.homeBadge).toContain('ars.png');
    expect(game?.awayBadge).toBeNull();
    expect(game?.thumb).toBeNull();
    const bare = normalizeEvent(raw(), 'PL');
    expect(bare?.venue).toBeNull();
    expect(bare?.round).toBeNull();
  });

  it('keeps unplayed games scoreless and not live', () => {
    const game = normalizeEvent(
      raw({ intHomeScore: null, intAwayScore: null, strStatus: 'NS' }),
      'PL',
    );
    expect(game?.homeScore).toBeNull();
    expect(game?.isLive).toBe(false);
  });
});

describe('dedupe/sort/group', () => {
  const game = (over: Partial<Game>): Game => ({
    id: 'x',
    league: 'Premier League',
    leagueId: '4328',
    homeTeamId: null,
    awayTeamId: null,
    homeTeam: 'A',
    awayTeam: 'B',
    homeScore: null,
    awayScore: null,
    status: null,
    startTime: null,
    isLive: false,
    venue: null,
    round: null,
    homeBadge: null,
    awayBadge: null,
    thumb: null,
    ...over,
  });

  it('dedupes by id keeping first', () => {
    const games = [game({ id: '1', homeScore: 1 }), game({ id: '1', homeScore: 9 }), game({ id: '2' })];
    const out = dedupeGames(games);
    expect(out).toHaveLength(2);
    expect(out[0].homeScore).toBe(1);
  });

  it('sorts live first, then earliest start, unknown times last', () => {
    const games = [
      game({ id: 'late', startTime: '2026-12-30T22:00:00.000Z' }),
      game({ id: 'live', isLive: true, startTime: '2026-12-30T23:00:00.000Z' }),
      game({ id: 'unknown' }),
      game({ id: 'early', startTime: '2026-12-30T18:00:00.000Z' }),
    ];
    expect(sortGames(games).map((g) => g.id)).toEqual(['live', 'early', 'late', 'unknown']);
  });

  it('groups by league and prepareGames dedupes+sorts', () => {
    const games = [
      game({ id: '1', league: 'La Liga' }),
      game({ id: '1', league: 'La Liga' }),
      game({ id: '2', league: 'Premier League', isLive: true }),
    ];
    expect(Object.keys(groupByLeague(games)).sort()).toEqual(['La Liga', 'Premier League']);
    expect(prepareGames(games).map((g) => g.id)).toEqual(['2', '1']);
  });
});
