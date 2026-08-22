import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';
import { LEAGUES } from '../../../lib/leagues';

const API_KEY = process.env.SPORTS_API_KEY || '3';
const BASE_URL = `https://www.thesportsdb.com/api/v1/json/${API_KEY}`;

async function fetchLeagueLive(leagueId: string, sportLabel: string) {
  const res = await fetch(`${BASE_URL}/livescore.php?s=${sportLabel}`);
  if (!res.ok) return [];
  const data = await res.json();
  const events = data.events ?? [];
  return events.filter((e: any) => e.idLeague === leagueId);
}

async function fetchLeagueUpcoming(leagueId: string) {
  const res = await fetch(`${BASE_URL}/eventsnextleague.php?id=${leagueId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.events ?? [];
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sport = (searchParams.get('sport') || 'soccer') as keyof typeof LEAGUES;
  const sportLabel = sport === 'soccer' ? 'Soccer' : 'Basketball';

  const leagues = LEAGUES[sport] || [];
  let events: any[] = [];

  for (const league of leagues) {
    const live = await fetchLeagueLive(league.id, sportLabel);
    if (live.length > 0) {
      events = events.concat(live.map((e: any) => ({ ...e, __league: league.name })));
    } else {
      const upcoming = await fetchLeagueUpcoming(league.id);
      events = events.concat(upcoming.map((e: any) => ({ ...e, __league: league.name })));
    }
  }

  for (const event of events) {
    if (!event?.idEvent) continue;
    try {
      await prisma.game.upsert({
        where: { id: event.idEvent },
        update: {
          homeScore: event.intHomeScore ? parseInt(event.intHomeScore) : null,
          awayScore: event.intAwayScore ? parseInt(event.intAwayScore) : null,
          status: event.strStatus || null,
        },
        create: {
          id: event.idEvent,
          sport: sportLabel,
          league: event.__league,
          leagueId: event.idLeague,
          homeTeam: event.strHomeTeam,
          awayTeam: event.strAwayTeam,
          homeScore: event.intHomeScore ? parseInt(event.intHomeScore) : null,
          awayScore: event.intAwayScore ? parseInt(event.intAwayScore) : null,
          status: event.strStatus || null,
          startTime: new Date(`${event.dateEvent}T${event.strTime || '00:00:00'}`),
        },
      });
    } catch (err) {
      console.error('Upsert failed for event', event.idEvent, err);
    }
  }

  return NextResponse.json(events);
}