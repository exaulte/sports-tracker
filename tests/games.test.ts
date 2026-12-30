import { describe, expect, it } from 'vitest';
import {
  dedupeGames,
  groupByLeague,
  normalizeEvent,
  normalizeEvents,
  parseScore,
  prepareGames,
  sortGames,
  statusLabel,
  type Game,
  type RawEvent,
} from '../lib/games';
import { LEAGUES } from '../lib/leagues';

const PL = LEAGUES.soccer[0];

// Trimmed from a real ESPN scoreboard payload (2026-12-30):
// Fulham 1-2 Arsenal, full time at Craven Cottage.
const finished: RawEvent = {
  id: '401879191',
  date: '2026-12-30T19:30Z',
  competitions: [
    {
      venue: { fullName: 'Craven Cottage' },
      status: {
        displayClock: "90'+5'",
        period: 2,
        type: {
          state: 'post',
          completed: true,
          description: 'Full Time',
          detail: 'FT',
          shortDetail: 'FT',
        },
      },
      competitors: [
        {
          homeAway: 'home',
          score: '1',
          form: 'WDLWL',
          team: {
            id: '370',
            displayName: 'Fulham',
            logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/370.png',
          },
        },
        {
          homeAway: 'away',
          score: '2',
          form: 'WWWDW',
          team: {
            id: '359',
            displayName: 'Arsenal',
            logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
          },
        },
      ],
    },
  ],
};

// Trimmed real pre-game payload: ESPN reports score "0" before kickoff.
const scheduled: RawEvent = {
  id: '401882754',
  date: '2027-01-02T20:00Z',
  competitions: [
    {
      venue: { fullName: 'RCDE Stadium' },
      status: {
        type: {
          state: 'pre',
          completed: false,
          description: 'Scheduled',
          detail: 'Sat, January 2nd at 3:00 PM EST',
          shortDetail: 'Scheduled',
        },
      },
      competitors: [
        { homeAway: 'home', score: '0', team: { id: '88', displayName: 'Espanyol' } },
        { homeAway: 'away', score: '0', team: { id: '83', displayName: 'Barcelona' } },
      ],
    },
  ],
};

const live: RawEvent = {
  id: 'live1',
  date: '2026-12-30T20:00Z',
  competitions: [
    {
      status: {
        displayClock: "67'",
        period: 2,
        type: { state: 'in', completed: false, detail: "67'", shortDetail: "67'" },
      },
      competitors: [
        { homeAway: 'home', score: '2', team: { id: '363', displayName: 'Chelsea' } },
        { homeAway: 'away', score: '1', team: { id: '364', displayName: 'Liverpool' } },
      ],
    },
  ],
};

describe('parseScore', () => {
  it('parses strings and numbers', () => {
    expect(parseScore('3')).toBe(3);
    expect(parseScore(0)).toBe(0);
    expect(parseScore({ value: 2 })).toBe(2); // team-schedule shape
  });
  it('returns null for missing/junk/negative', () => {
    for (const v of [null, undefined, '', 'abc', '-1']) expect(parseScore(v)).toBeNull();
  });
});

describe('statusLabel', () => {
  it('labels pre/in/post from ESPN state', () => {
    expect(statusLabel(scheduled)).toBe('Scheduled'); // not the full date detail
    expect(statusLabel(live)).toBe("67'");
    expect(statusLabel(finished)).toBe('FT');
  });
});

describe('normalizeEvent', () => {
  it('maps a finished ESPN event to a typed Game', () => {
    expect(normalizeEvent(finished, PL)).toMatchObject({
      id: '401879191',
      league: 'Premier League',
      leagueId: 'eng.1',
      homeTeamId: '370',
      awayTeamId: '359',
      homeTeam: 'Fulham',
      awayTeam: 'Arsenal',
      homeScore: 1,
      awayScore: 2,
      status: 'FT',
      state: 'post',
      startTime: '2026-12-30T19:30:00.000Z',
      isLive: false,
      venue: 'Craven Cottage',
    });
    expect(normalizeEvent(finished, PL)?.homeBadge).toContain('370.png');
  });

  it('keeps scheduled games scoreless despite ESPN "0" scores', () => {
    const game = normalizeEvent(scheduled, LEAGUES.soccer[1]);
    expect(game?.homeScore).toBeNull();
    expect(game?.awayScore).toBeNull();
    expect(game?.state).toBe('pre');
    expect(game?.isLive).toBe(false);
  });

  it('marks in-progress games live with scores', () => {
    const game = normalizeEvent(live, PL);
    expect(game?.isLive).toBe(true);
    expect(game?.homeScore).toBe(2);
  });

  it('drops events missing id or a competitor', () => {
    expect(normalizeEvent({ ...finished, id: null }, PL)).toBeNull();
    expect(normalizeEvent({ id: 'x', competitions: [{ competitors: [] }] }, PL)).toBeNull();
    expect(normalizeEvents([finished, { id: null }], PL)).toHaveLength(1);
  });
});

describe('dedupe/sort/group', () => {
  const game = (over: Partial<Game>): Game => ({
    id: 'x',
    league: 'Premier League',
    leagueId: 'eng.1',
    homeTeamId: null,
    awayTeamId: null,
    homeTeam: 'A',
    awayTeam: 'B',
    homeScore: null,
    awayScore: null,
    status: null,
    state: 'pre',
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
    const out = dedupeGames([
      game({ id: '1', homeScore: 1 }),
      game({ id: '1', homeScore: 9 }),
      game({ id: '2' }),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].homeScore).toBe(1);
  });

  it('sorts live, then upcoming soonest, then finished most recent, unknown last', () => {
    const now = Date.parse('2026-12-30T21:00:00.000Z');
    const games = [
      game({ id: 'finished-old', state: 'post', startTime: '2026-12-29T20:00:00.000Z' }),
      game({ id: 'upcoming-late', startTime: '2027-01-02T20:00:00.000Z' }),
      game({ id: 'live', state: 'in', isLive: true, startTime: '2026-12-30T20:00:00.000Z' }),
      game({ id: 'unknown' }),
      game({ id: 'finished-recent', state: 'post', startTime: '2026-12-30T19:30:00.000Z' }),
      game({ id: 'upcoming-soon', startTime: '2027-01-01T20:00:00.000Z' }),
    ];
    expect(sortGames(games, now).map((g) => g.id)).toEqual([
      'live',
      'upcoming-soon',
      'upcoming-late',
      'finished-recent',
      'finished-old',
      'unknown',
    ]);
  });

  it('groups by league and prepareGames dedupes+sorts', () => {
    const games = [
      game({ id: '1', league: 'La Liga' }),
      game({ id: '1', league: 'La Liga' }),
      game({ id: '2', league: 'Premier League', isLive: true, state: 'in' }),
    ];
    expect(Object.keys(groupByLeague(games)).sort()).toEqual(['La Liga', 'Premier League']);
    expect(prepareGames(games).map((g) => g.id)).toEqual(['2', '1']);
  });
});
