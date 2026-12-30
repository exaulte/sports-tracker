import { NextResponse } from 'next/server';
import { fetchPlayers } from '../../../lib/sportsdb';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get('teamId');

  if (!teamId || !/^\d+$/.test(teamId)) {
    return NextResponse.json({ error: 'A numeric teamId is required' }, { status: 400 });
  }

  try {
    const players = await fetchPlayers(teamId);
    return NextResponse.json({ players });
  } catch (err) {
    console.error('Roster fetch failed:', err);
    return NextResponse.json({ players: [], error: 'Roster unavailable' }, { status: 502 });
  }
}
