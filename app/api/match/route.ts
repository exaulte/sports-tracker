import { NextResponse } from 'next/server';
import { fetchHeadToHead } from '../../../lib/sportsdb';
import { summarizeHeadToHead } from '../../../lib/match';

export const dynamic = 'force-dynamic';

const MAX_TEAM_NAME = 80;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const home = searchParams.get('home')?.trim();
  const away = searchParams.get('away')?.trim();
  const excludeId = searchParams.get('excludeId');

  if (
    !home ||
    !away ||
    home.length > MAX_TEAM_NAME ||
    away.length > MAX_TEAM_NAME ||
    home.toLowerCase() === away.toLowerCase()
  ) {
    return NextResponse.json(
      { error: 'Distinct home and away team names are required' },
      { status: 400 },
    );
  }

  try {
    const raw = await fetchHeadToHead(home, away);
    const summary = summarizeHeadToHead(raw, home, away, excludeId);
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
