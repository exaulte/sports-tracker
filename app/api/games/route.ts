import { NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
import { LEAGUES, isSportKey } from '../../../lib/leagues';
import { normalizeEvents, prepareGames, type Game } from '../../../lib/games';
import { fetchLeagueLive, fetchLeaguePast, fetchLeagueUpcoming } from '../../../lib/sportsdb';
import { fetchLeagueWithFallback, type FeedSource } from '../../../lib/feed';

export const dynamic = 'force-dynamic';

const SPORT_LABEL = { soccer: 'Soccer', basketball: 'Basketball' } as const;

/** Best-effort persistence; never blocks or fails the response. */
async function persist(games: Game[], sportLabel: string): Promise<void> {
  const prisma = getPrisma();
  if (!prisma || games.length === 0) return;
  try {
    await prisma.$transaction(
      games.map((game) =>
        prisma.game.upsert({
          where: { id: game.id },
          update: { homeScore: game.homeScore, awayScore: game.awayScore, status: game.status },
          create: {
            id: game.id,
            sport: sportLabel,
            league: game.league,
            leagueId: game.leagueId,
            homeTeam: game.homeTeam,
            awayTeam: game.awayTeam,
            homeScore: game.homeScore,
            awayScore: game.awayScore,
            status: game.status,
            startTime: game.startTime ? new Date(game.startTime) : new Date(),
          },
        }),
      ),
    );
  } catch (err) {
    console.error('Game persistence failed (serving scores anyway):', err);
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sportParam = searchParams.get('sport') ?? 'soccer';
  if (!isSportKey(sportParam)) {
    return NextResponse.json(
      { error: `Unknown sport "${sportParam}". Use one of: ${Object.keys(LEAGUES).join(', ')}` },
      { status: 400 },
    );
  }
  const sportLabel = SPORT_LABEL[sportParam];

  // Fetch leagues in parallel; one league failing must not sink the rest.
  // Per league: live -> upcoming -> recent results. Live scores appear to
  // be premium-only on the free/demo key, so failure there must fall
  // through instead of marking the league failed.
  const results = await Promise.allSettled(
    LEAGUES[sportParam].map(async (league) => {
      const { raw, source } = await fetchLeagueWithFallback({
        live: () => fetchLeagueLive(league.id, sportLabel),
        upcoming: () => fetchLeagueUpcoming(league.id),
        recent: () => fetchLeaguePast(league.id),
      });
      return { games: normalizeEvents(raw, league.name), source };
    }),
  );

  const games: Game[] = [];
  const failedLeagues: string[] = [];
  const sources: Record<string, FeedSource> = {};
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      games.push(...result.value.games);
      sources[LEAGUES[sportParam][i].name] = result.value.source;
    } else {
      failedLeagues.push(LEAGUES[sportParam][i].name);
      console.error(`League fetch failed: ${LEAGUES[sportParam][i].name}`, result.reason);
    }
  });

  const prepared = prepareGames(games);
  // Fire-and-forget: response latency shouldn't wait on the database.
  void persist(prepared, sportLabel);

  return NextResponse.json({
    games: prepared,
    failedLeagues,
    sources,
    fetchedAt: new Date().toISOString(),
  });
}
