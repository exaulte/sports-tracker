import { describe, expect, it } from 'vitest';
import { summarizeHeadToHead } from '../lib/match';
import type { RawEvent } from '../lib/games';
import { LEAGUES } from '../lib/leagues';

const PL = LEAGUES.soccer[0];

const meeting = (
  id: string,
  date: string,
  homeId: string,
  home: string,
  homeScore: string,
  awayId: string,
  away: string,
  awayScore: string,
  state = 'post',
): RawEvent => ({
  id,
  date,
  competitions: [
    {
      status: { type: { state, shortDetail: state === 'post' ? 'FT' : 'Scheduled' } },
      competitors: [
        { homeAway: 'home', score: homeScore, team: { id: homeId, displayName: home } },
        { homeAway: 'away', score: awayScore, team: { id: awayId, displayName: away } },
      ],
    },
  ],
});

// Arsenal (359) schedule slice: meetings with Chelsea (363) plus noise.
const schedule: RawEvent[] = [
  meeting('m1', '2026-08-23T16:30Z', '359', 'Arsenal', '2', '363', 'Chelsea', '1'),
  meeting('m1', '2026-08-23T16:30Z', '359', 'Arsenal', '2', '363', 'Chelsea', '1'), // dup
  meeting('current', '2027-01-10T16:30Z', '363', 'Chelsea', '0', '359', 'Arsenal', '0', 'pre'),
  meeting('m2', '2026-11-29T16:30Z', '363', 'Chelsea', '0', '359', 'Arsenal', '3'),
  meeting('m3', '2026-09-20T16:30Z', '359', 'Arsenal', '1', '364', 'Liverpool', '1'), // other team
];

describe('summarizeHeadToHead', () => {
  it('keeps finished meetings between the two ids, newest first, counts wins', () => {
    const summary = summarizeHeadToHead(schedule, PL, '363', '359', 'current');
    expect(summary.meetings.map((m) => m.id)).toEqual(['m2', 'm1']);
    // Current fixture is Chelsea home: Arsenal won both meetings.
    expect(summary.homeWins).toBe(0);
    expect(summary.awayWins).toBe(2);
    expect(summary.draws).toBe(0);
  });

  it('counts draws and caps at the limit; empty schedule is empty summary', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      meeting(`d${i}`, `2026-0${i + 1}-01T16:30Z`, '359', 'Arsenal', '1', '363', 'Chelsea', '1'),
    );
    const summary = summarizeHeadToHead(many, PL, '359', '363');
    expect(summary.meetings).toHaveLength(5);
    expect(summary.draws).toBe(5);
    expect(summarizeHeadToHead([], PL, '359', '363')).toEqual({
      meetings: [],
      homeWins: 0,
      awayWins: 0,
      draws: 0,
    });
  });
});
