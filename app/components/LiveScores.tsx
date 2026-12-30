'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { LEAGUES, type SportKey } from '../../lib/leagues';
import type { Game } from '../../lib/games';
import type { Player } from '../../lib/espn';
import type { LeagueStandings } from '../../lib/standings';
import type { HeadToHeadSummary } from '../../lib/match';
import { filterFavoriteGames, sortFavoritesFirst } from '../../lib/favorites';
import { useFavorites } from './useFavorites';
import Standings from './Standings';

interface GamesResponse {
  games: Game[];
  failedLeagues: string[];
  fetchedAt: string;
}

interface StandingsResponse {
  standings: LeagueStandings[];
  failedLeagues: string[];
  season: string;
  fetchedAt: string;
}

type View = 'scores' | 'standings';

const REFRESH_MS: Record<SportKey, number> = { soccer: 15000, basketball: 60000 };

function formatStart(startTime: string | null): string | null {
  if (!startTime) return null;
  const d = new Date(startTime);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function LiveScores() {
  const [sport, setSport] = useState<SportKey>('soccer');
  const [view, setView] = useState<View>('scores');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedLeagues, setFailedLeagues] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [rosterCache, setRosterCache] = useState<Record<string, Player[]>>({});
  const [rosterLoading, setRosterLoading] = useState<string | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [standings, setStandings] = useState<LeagueStandings[]>([]);
  const [standingsFailed, setStandingsFailed] = useState<string[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [standingsError, setStandingsError] = useState<string | null>(null);
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);
  const [h2hCache, setH2hCache] = useState<Record<string, HeadToHeadSummary>>({});
  const [h2hLoading, setH2hLoading] = useState<string | null>(null);
  const [h2hError, setH2hError] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const standingsSeq = useRef(0);
  const { favorites, toggle: toggleFavoriteTeam, has: isFavoriteTeam } = useFavorites();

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

  const fetchStandings = useCallback(async (forSport: SportKey) => {
    const seq = ++standingsSeq.current;
    setStandingsLoading(true);
    try {
      const res = await fetch(`/api/standings?sport=${forSport}`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as StandingsResponse;
      if (seq !== standingsSeq.current) return;
      setStandings(data.standings);
      setStandingsFailed(data.failedLeagues ?? []);
      setStandingsError(null);
    } catch {
      if (seq === standingsSeq.current) {
        setStandingsError('Could not load standings. Check your connection and retry.');
      }
    } finally {
      if (seq === standingsSeq.current) setStandingsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Standings load syncs state with the external table API on view/sport change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (view === 'standings') void fetchStandings(sport);
  }, [view, sport, fetchStandings]);

  const toggleRoster = async (teamId: string | null, leagueId: string | null) => {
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
        const res = await fetch(`/api/players?teamId=${teamId}&league=${leagueId ?? ''}`);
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

  const toggleMatchDetail = async (game: Game) => {
    if (expandedMatch === game.id) {
      setExpandedMatch(null);
      return;
    }
    setExpandedMatch(game.id);
    setH2hError(null);
    if (!h2hCache[game.id]) {
      setH2hLoading(game.id);
      try {
        const params = new URLSearchParams({
          league: game.leagueId ?? '',
          homeTeamId: game.homeTeamId ?? '',
          awayTeamId: game.awayTeamId ?? '',
          excludeId: game.id,
        });
        const res = await fetch(`/api/match?${params.toString()}`);
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = (await res.json()) as HeadToHeadSummary;
        setH2hCache((prev) => ({ ...prev, [game.id]: data }));
      } catch {
        setH2hError('Head-to-head history unavailable right now.');
      } finally {
        setH2hLoading(null);
      }
    }
  };

  const visibleGames = useMemo(() => {
    const pinned = sortFavoritesFirst(games, favorites);
    return favoritesOnly ? filterFavoriteGames(pinned, favorites) : pinned;
  }, [games, favorites, favoritesOnly]);

  const starButton = (teamId: string | null, name: string) => {
    if (!teamId) return null;
    const favorite = isFavoriteTeam(teamId);
    return (
      <button
        type="button"
        onClick={() => toggleFavoriteTeam({ id: teamId, name })}
        aria-pressed={favorite}
        aria-label={`${favorite ? 'Remove' : 'Add'} ${name} ${favorite ? 'from' : 'to'} favorites`}
        className={`text-base leading-none transition-colors ${
          favorite ? 'text-amber-300' : 'text-zinc-600 hover:text-amber-300'
        }`}
      >
        {favorite ? '★' : '☆'}
      </button>
    );
  };

  const teamRow = (game: Game, side: 'home' | 'away') => {
    const teamId = side === 'home' ? game.homeTeamId : game.awayTeamId;
    const name = side === 'home' ? game.homeTeam : game.awayTeam;
    const badge = side === 'home' ? game.homeBadge : game.awayBadge;
    return (
      <span className="flex items-center gap-2">
        {badge && (
          <Image src={badge} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" unoptimized />
        )}
        <button
          type="button"
          onClick={() => void toggleRoster(teamId, game.leagueId)}
          aria-expanded={teamId !== null && expandedTeam === teamId}
          className="font-semibold text-white text-left hover:text-blue-400 transition-colors"
        >
          {name}
        </button>
        {starButton(teamId, name)}
      </span>
    );
  };

  const tabClass = (active: boolean) =>
    `px-5 py-2.5 rounded-full capitalize text-sm font-medium transition-all duration-200 ${
      active
        ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-500/30'
        : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 hover:border-white/20'
    }`;

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          Live Sports Tracker
        </h1>
        {lastUpdated && view === 'scores' && (
          <p className="mt-3 text-xs text-zinc-500">
            Updated {lastUpdated.toLocaleTimeString()} · refreshes every{' '}
            {REFRESH_MS[sport] / 1000}s
          </p>
        )}
      </div>

      <div className="flex justify-center gap-3 mb-4" role="tablist" aria-label="Sport">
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
                setExpandedMatch(null);
                setSport(key);
              }
            }}
            className={tabClass(sport === key)}
          >
            {key}
          </button>
        ))}
      </div>

      <div className="flex justify-center gap-3 mb-10" role="tablist" aria-label="View">
        {(['scores', 'standings'] as View[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={tabClass(view === key)}
          >
            {key}
          </button>
        ))}
      </div>

      {view === 'standings' ? (
        <Standings
          sport={sport}
          standings={standings}
          failedLeagues={standingsFailed}
          loading={standingsLoading}
          error={standingsError}
          onRetry={() => void fetchStandings(sport)}
          isFavorite={isFavoriteTeam}
          onToggleFavorite={toggleFavoriteTeam}
        />
      ) : (
        <>
          <div className="flex justify-center mb-6">
            <button
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                favoritesOnly
                  ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                  : 'bg-white/5 text-zinc-400 border border-white/10 hover:bg-white/10'
              }`}
            >
              ★ Favorites only{favorites.length > 0 ? ` (${favorites.length})` : ''}
            </button>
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

          {!loading && !error && visibleGames.length === 0 && (
            <p className="text-center text-zinc-400">
              {favoritesOnly
                ? 'No favorite-team games right now. Star a team to pin its games here.'
                : 'No games found right now.'}
            </p>
          )}

          <div className="grid gap-4">
            {visibleGames.map((game) => {
              const h2h = h2hCache[game.id];
              const startLabel = formatStart(game.startTime);
              return (
                <div
                  key={game.id}
                  className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs uppercase tracking-wide text-blue-400/80 font-medium mb-1">
                        {game.league}
                      </span>
                      {teamRow(game, 'home')}
                      {teamRow(game, 'away')}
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
                        {game.isLive
                          ? `● LIVE ${game.status ?? ''}`.trim()
                          : (game.status ?? 'Scheduled')}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleMatchDetail(game)}
                        aria-expanded={expandedMatch === game.id}
                        className="mt-1 text-xs text-blue-300 hover:text-blue-200 transition-colors"
                      >
                        {expandedMatch === game.id ? 'Hide details' : 'Match details'}
                      </button>
                    </div>
                  </div>

                  {expandedMatch === game.id && (
                    <div className="mt-4 pt-4 border-t border-white/10 text-sm text-zinc-300">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                        {startLabel && (
                          <>
                            <dt className="text-zinc-500">Kickoff</dt>
                            <dd>{startLabel}</dd>
                          </>
                        )}
                        {game.venue && (
                          <>
                            <dt className="text-zinc-500">Venue</dt>
                            <dd>{game.venue}</dd>
                          </>
                        )}
                        {game.round && (
                          <>
                            <dt className="text-zinc-500">Round</dt>
                            <dd>{game.round}</dd>
                          </>
                        )}
                        <dt className="text-zinc-500">League</dt>
                        <dd>{game.league}</dd>
                        <dt className="text-zinc-500">Status</dt>
                        <dd>{game.isLive ? `Live (${game.status ?? ''})` : (game.status ?? 'Scheduled')}</dd>
                      </dl>

                      <h3 className="mt-4 mb-2 font-semibold text-white">Head-to-head</h3>
                      {h2hLoading === game.id && (
                        <p className="text-zinc-400">Loading past meetings...</p>
                      )}
                      {h2hLoading !== game.id && h2hError && (
                        <p className="text-red-300" role="alert">
                          {h2hError}
                        </p>
                      )}
                      {h2hLoading !== game.id && !h2hError && h2h && (
                        <>
                          {h2h.meetings.length === 0 ? (
                            <p className="text-zinc-400">No meetings yet this season.</p>
                          ) : (
                            <>
                              <p className="text-xs text-zinc-400 mb-2">
                                This season: {game.homeTeam} {h2h.homeWins} wins ·{' '}
                                {h2h.draws} draws · {game.awayTeam} {h2h.awayWins} wins
                              </p>
                              <ul className="grid gap-1">
                                {h2h.meetings.map((m) => (
                                  <li key={m.id} className="flex justify-between gap-3">
                                    <span>
                                      {m.homeTeam} vs {m.awayTeam}
                                    </span>
                                    <span className="tabular-nums text-white">
                                      {m.homeScore} : {m.awayScore}
                                    </span>
                                    <span className="text-zinc-500">
                                      {formatStart(m.startTime) ?? ''}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}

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
                              <div key={player.id} className="text-sm">
                                <span className="text-white font-medium">{player.name}</span>
                                <span className="text-zinc-400 text-xs block">
                                  {[player.position, player.nationality]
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
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
