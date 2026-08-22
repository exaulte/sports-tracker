import { NextResponse } from 'next/server';

const API_KEY = process.env.SPORTS_API_KEY || '3';
const BASE_URL = `https://www.thesportsdb.com/api/v1/json/${API_KEY}`;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get('teamId');

  if (!teamId) {
    return NextResponse.json({ error: 'teamId required' }, { status: 400 });
  }

  const res = await fetch(`${BASE_URL}/lookup_all_players.php?id=${teamId}`);
  if (!res.ok) {
    return NextResponse.json({ players: [] });
  }

  const data = await res.json();
  return NextResponse.json({ players: data.player ?? [] });
}