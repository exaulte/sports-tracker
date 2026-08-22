'use client';
import { useEffect, useState } from 'react';
import { LEAGUES, SportKey } from '../../lib/leagues';

type Game = {
  idEvent: string;
  strHomeTeam: string;
  strAwayTeam: string;
  intHomeScore: string | null;
  intAwayScore: string | null;
  strStatus: string | null;
  __league: string;
};

export default function LiveScores() {
  const [sport, setSport] = useState<SportKey>('soccer');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchGames = async () => {
      setLoading(true);
      const res = await fetch(`/api/games?sport=${sport}`);
      const data = await res.json();
      if (active) {
        setGames(data);
        setLoading(false);
      }
    };

    fetchGames();
    const interval = setInterval(fetchGames, sport === 'soccer' ? 15000 : 60000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sport]);

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4 text-black">Live Sports Tracker</h1>

      <div className="flex gap-2 mb-6">
        {(Object.keys(LEAGUES) as SportKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setSport(key)}
            className={`px-4 py-2 rounded capitalize ${
              sport === key ? 'bg-blue-600 text-white' : 'bg-gray-200 text-black'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {loading && <p className="text-black">Loading...</p>}
      {!loading && games.length === 0 && (
        <p className="text-black">No games found right now.</p>
      )}

      <div className="grid gap-3">
        {games.map((game) => (
          <div
            key={game.idEvent}
            className="border rounded-lg p-4 flex items-center justify-between bg-white shadow-sm"
          >
            <div className="flex flex-col">
              <span className="text-xs text-black mb-1">{game.__league}</span>
              <span className="font-medium text-black">{game.strHomeTeam}</span>
              <span className="font-medium text-black">{game.strAwayTeam}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="font-bold text-lg text-black">
                {game.intHomeScore ?? '-'} : {game.intAwayScore ?? '-'}
              </span>
              <span className="text-xs text-black">{game.strStatus ?? 'Scheduled'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
