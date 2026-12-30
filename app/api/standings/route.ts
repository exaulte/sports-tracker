import { NextResponse } from 'next/server';
import { LEAGUES, isSportKey } from '../../../lib/leagues';
import { fetchLeagueTable } from '../../../lib/sportsdb';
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
  const season = seasonForSport(sportParam);

  // Leagues in parallel; one failing table must not sink the rest.
  const results = await Promise.allSettled(
    LEAGUES[sportParam].map(async (league) => {
      const raw = await fetchLeagueTable(league.id, season);
      if (raw.length === 0) throw new Error(`No table rows for ${league.name} ${season}`);
      return normalizeStandings(raw, league.name, league.id, season);
    }),
  );

  const standings: LeagueStandings[] = [];
  const failedLeagues: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') standings.push(result.value);
    else {
      failedLeagues.push(LEAGUES[sportParam][i].name);
      console.error(`Standings fetch failed: ${LEAGUES[sportParam][i].name}`, result.reason);
    }
  });

  return NextResponse.json({
    standings,
    failedLeagues,
    season,
    fetchedAt: new Date().toISOString(),
  });
}
