'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LEAGUES, type SportKey } from '../../lib/leagues';
import type { Game } from '../../lib/games';
import type { Player } from '../../lib/sportsdb';

interface GamesResponse {
  games: Game[];
  failedLeagues: string[];
  fetchedAt: string;
}

const REFRESH_MS: Record<SportKey, number> = { soccer: 15000, basketball: 60000 };

export default function LiveScores() {
  const [sport, setSport] = useState<SportKey>('soccer');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedLeagues, setFailedLeagues] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [rosterCache, setRosterCache] = useState<Record<string, Player[]>>({});
  const [rosterLoading, setRosterLoading] = useState<string | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const fetchGames = useCallback(async (forSport: SportKey) => {
    const seq = ++requestSeq.current;
    try {
      const res = await fetch(`/api/games?sport=${forSport}`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as GamesResponse;
      if (seq !== requestSeq.current) return; // stale response after sport switch
      setGames(data.games);
      setFailedLeagues(data.failedLeagues ?? []);
      setLastUpdated(new Date(data.fetchedAt));
      setError(null);
    } catch {
      if (seq === requestSeq.current) {
        setError('Could not load scores. Check your connection and retry.');
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial load + polling sync state with the external scores API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchGames(sport);
    const interval = setInterval(() => void fetchGames(sport), REFRESH_MS[sport]);
    return () => clearInterval(interval);
  }, [sport, fetchGames]);

  const toggleRoster = async (teamId: string | null) => {
    if (!teamId) return;
    if (expandedTeam === teamId) {
      setExpandedTeam(null);
      return;
    }
    setExpandedTeam(teamId);
    setRosterError(null);
    if (!rosterCache[teamId]) {
      setRosterLoading(teamId);
      try {
        const res = await fetch(`/api/players?teamId=${teamId}`);
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = (await res.json()) as { players: Player[] };
        setRosterCache((prev) => ({ ...prev, [teamId]: data.players ?? [] }));
      } catch {
        setRosterError('Roster unavailable right now.');
      } finally {
        setRosterLoading(null);
      }
    }
  };

  const teamButton = (game: Game, side: 'home' | 'away') => {
    const teamId = side === 'home' ? game.homeTeamId : game.awayTeamId;
    const name = side === 'home' ? game.homeTeam : game.awayTeam;
    return (
      <button
        type="button"
        onClick={() => void toggleRoster(teamId)}
        aria-expanded={teamId !== null && expandedTeam === teamId}
        className="font-semibold text-white text-left hover:text-blue-400 transition-colors"
      >
        {name}
      </button>
    );
  };

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          Live Sports Tracker
        </h1>
        {lastUpdated && (
          <p className="mt-3 text-xs text-zinc-500">
            Updated {lastUpdated.toLocaleTimeString()} · refreshes every{' '}
            {REFRESH_MS[sport] / 1000}s
          </p>
        )}
      </div>

      <div className="flex justify-center gap-3 mb-10" role="tablist" aria-label="Sport">
        {(Object.keys(LEAGUES) as SportKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={sport === key}
            onClick={() => {
              if (key !== sport) {
                setLoading(true);
                setError(null);
                setSport(key);
              }
            }}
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

      {!loading && error && (
        <div className="text-center" role="alert">
          <p className="text-red-300">{error}</p>
          <button
            type="button"
            onClick={() => void fetchGames(sport)}
            className="mt-4 px-5 py-2 rounded-full bg-white/10 text-white text-sm hover:bg-white/20 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && failedLeagues.length > 0 && (
        <p className="text-center text-amber-300/90 text-sm mb-6" role="status">
          {failedLeagues.join(', ')} data is temporarily unavailable — showing the rest.
        </p>
      )}

      {!loading && !error && games.length === 0 && (
        <p className="text-center text-zinc-400">No games found right now.</p>
      )}

      <div className="grid gap-4">
        {games.map((game) => (
          <div
            key={game.id}
            className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-wide text-blue-400/80 font-medium mb-1">
                  {game.league}
                </span>
                {teamButton(game, 'home')}
                {teamButton(game, 'away')}
              </div>

              <div className="flex flex-col items-end gap-1">
                <span className="font-bold text-2xl text-white tabular-nums">
                  {game.homeScore ?? '–'} : {game.awayScore ?? '–'}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    game.isLive
                      ? 'bg-red-500/20 text-red-300 border border-red-400/40'
                      : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  {game.isLive ? `● LIVE ${game.status ?? ''}`.trim() : (game.status ?? 'Scheduled')}
                </span>
              </div>
            </div>

            {(expandedTeam === game.homeTeamId || expandedTeam === game.awayTeamId) &&
              expandedTeam !== null && (
                <div className="mt-4 pt-4 border-t border-white/10">
                  {rosterLoading === expandedTeam && (
                    <p className="text-sm text-zinc-400">Loading roster...</p>
                  )}
                  {rosterLoading !== expandedTeam && rosterError && (
                    <p className="text-sm text-red-300" role="alert">
                      {rosterError}
                    </p>
                  )}
                  {rosterLoading !== expandedTeam && !rosterError && (
                    <div className="grid grid-cols-2 gap-2">
                      {(rosterCache[expandedTeam] || []).slice(0, 12).map((player) => (
                        <div key={player.idPlayer} className="text-sm">
                          <span className="text-white font-medium">{player.strPlayer}</span>
                          <span className="text-zinc-400 text-xs block">
                            {[player.strPosition, player.strNationality]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </div>
                      ))}
                      {(rosterCache[expandedTeam] || []).length === 0 && (
                        <p className="text-sm text-zinc-400 col-span-2">
                          No roster data available.
                        </p>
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
