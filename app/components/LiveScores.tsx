'use client';
import { useEffect, useState } from 'react';
import { LEAGUES, SportKey } from '../../lib/leagues';

type Game = {
  idEvent: string;
  idHomeTeam: string;
  idAwayTeam: string;
  strHomeTeam: string;
  strAwayTeam: string;
  intHomeScore: string | null;
  intAwayScore: string | null;
  strStatus: string | null;
  __league: string;
};

type Player = {
  idPlayer: string;
  strPlayer: string;
  strPosition: string;
  strNationality: string;
};

export default function LiveScores() {
  const [sport, setSport] = useState<SportKey>('soccer');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [rosterCache, setRosterCache] = useState<Record<string, Player[]>>({});
  const [rosterLoading, setRosterLoading] = useState<string | null>(null);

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

  const toggleRoster = async (teamId: string) => {
    if (expandedTeam === teamId) {
      setExpandedTeam(null);
      return;
    }

    setExpandedTeam(teamId);

    if (!rosterCache[teamId]) {
      setRosterLoading(teamId);
      const res = await fetch(`/api/players?teamId=${teamId}`);
      const data = await res.json();
      setRosterCache((prev) => ({ ...prev, [teamId]: data.players ?? [] }));
      setRosterLoading(null);
    }
  };

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          Live Sports Tracker
        </h1>
      </div>

      <div className="flex justify-center gap-3 mb-10">
        {(Object.keys(LEAGUES) as SportKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setSport(key)}
            className={`px-5 py-2.5 rounded-full capitalize text-sm font-medium transition-all duration-200 ${
              sport === key
                ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-500/30'
                : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 hover:border-white/20'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {loading && <p className="text-center text-zinc-400 animate-pulse">Loading...</p>}
      {!loading && games.length === 0 && (
        <p className="text-center text-zinc-400">No games found right now.</p>
      )}

      <div className="grid gap-4">
        {games.map((game) => (
          <div
            key={game.idEvent}
            className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-wide text-blue-400/80 font-medium mb-1">
                  {game.__league}
                </span>
                <button
                  onClick={() => toggleRoster(game.idHomeTeam)}
                  className="font-semibold text-white text-left hover:text-blue-400 transition-colors"
                >
                  {game.strHomeTeam}
                </button>
                <button
                  onClick={() => toggleRoster(game.idAwayTeam)}
                  className="font-semibold text-white text-left hover:text-blue-400 transition-colors"
                >
                  {game.strAwayTeam}
                </button>
              </div>

              <div className="flex flex-col items-end gap-1">
                <span className="font-bold text-2xl text-white tabular-nums">
                  {game.intHomeScore ?? '–'} : {game.intAwayScore ?? '–'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
                  {game.strStatus ?? 'Scheduled'}
                </span>
              </div>
            </div>

            {(expandedTeam === game.idHomeTeam || expandedTeam === game.idAwayTeam) && (
              <div className="mt-4 pt-4 border-t border-white/10">
                {rosterLoading === expandedTeam && (
                  <p className="text-sm text-zinc-400">Loading roster...</p>
                )}
                {rosterLoading !== expandedTeam && (
                  <div className="grid grid-cols-2 gap-2">
                    {(rosterCache[expandedTeam] || []).slice(0, 12).map((player) => (
                      <div key={player.idPlayer} className="text-sm">
                        <span className="text-white font-medium">{player.strPlayer}</span>
                        <span className="text-zinc-400 text-xs block">
                          {player.strPosition} · {player.strNationality}
                        </span>
                      </div>
                    ))}
                    {(rosterCache[expandedTeam] || []).length === 0 && (
                      <p className="text-sm text-zinc-400 col-span-2">No roster data available.</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}