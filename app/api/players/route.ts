import { NextResponse } from 'next/server';
import { leagueById } from '../../../lib/leagues';
import { fetchPlayers } from '../../../lib/espn';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get('teamId');
  // ESPN team ids are league-scoped, so the league slug is required.
  const league = leagueById(searchParams.get('league'));

  if (!teamId || !/^\d+$/.test(teamId) || !league) {
    return NextResponse.json(
      { error: 'A numeric teamId and a tracked league slug are required' },
      { status: 400 },
    );
  }

  try {
    const players = await fetchPlayers(league, teamId);
    return NextResponse.json({ players });
  } catch (err) {
    console.error('Roster fetch failed:', err);
    return NextResponse.json({ players: [], error: 'Roster unavailable' }, { status: 502 });
  }
}
