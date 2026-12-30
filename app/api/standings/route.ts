import { NextResponse } from 'next/server';
import { LEAGUES, isSportKey } from '../../../lib/leagues';
import { fetchLeagueStandings } from '../../../lib/espn';
import { normalizeStandings, seasonForSport, type LeagueStandings } from '../../../lib/standings';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sportParam = searchParams.get('sport') ?? 'soccer';
  if (!isSportKey(sportParam)) {
    return NextResponse.json(
      { error: `Unknown sport "${sportParam}". Use one of: ${Object.keys(LEAGUES).join(', ')}` },
      { status: 400 },
    );
  }

  // Leagues in parallel; one failing table must not sink the rest.
  // NBA yields two tables (Eastern/Western Conference).
  const results = await Promise.allSettled(
    LEAGUES[sportParam].map(async (league) => {
      const { tables, season } = await fetchLeagueStandings(league);
      return tables.map((table) =>
        normalizeStandings(
          table.entries,
          table.name,
          league.id,
          season ?? seasonForSport(sportParam),
        ),
      );
    }),
  );

  const standings: LeagueStandings[] = [];
  const failedLeagues: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') standings.push(...result.value);
    else {
      failedLeagues.push(LEAGUES[sportParam][i].name);
      console.error(`Standings fetch failed: ${LEAGUES[sportParam][i].name}`, result.reason);
    }
  });

  return NextResponse.json({
    standings,
    failedLeagues,
    season: standings[0]?.season ?? seasonForSport(sportParam),
    fetchedAt: new Date().toISOString(),
  });
}
