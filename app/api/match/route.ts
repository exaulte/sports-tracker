import { NextResponse } from 'next/server';
import { leagueById } from '../../../lib/leagues';
import { fetchTeamSchedule } from '../../../lib/espn';
import { summarizeHeadToHead } from '../../../lib/match';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const league = leagueById(searchParams.get('league'));
  const homeTeamId = searchParams.get('homeTeamId');
  const awayTeamId = searchParams.get('awayTeamId');
  const excludeId = searchParams.get('excludeId');

  if (
    !league ||
    !homeTeamId ||
    !awayTeamId ||
    !/^\d+$/.test(homeTeamId) ||
    !/^\d+$/.test(awayTeamId) ||
    homeTeamId === awayTeamId
  ) {
    return NextResponse.json(
      { error: 'A tracked league slug and distinct numeric team ids are required' },
      { status: 400 },
    );
  }

  try {
    // ESPN has no H2H endpoint: derive meetings from the home team's
    // current-season schedule.
    const schedule = await fetchTeamSchedule(league, homeTeamId);
    const summary = summarizeHeadToHead(schedule, league, homeTeamId, awayTeamId, excludeId);
    return NextResponse.json({ ...summary, fetchedAt: new Date().toISOString() });
  } catch (err) {
    console.error('Head-to-head fetch failed:', err);
    // Detail view degrades gracefully: empty history, not a broken page.
    return NextResponse.json(
      { meetings: [], homeWins: 0, awayWins: 0, draws: 0, error: 'Head-to-head unavailable' },
      { status: 502 },
    );
  }
}
