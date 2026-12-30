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
import { leagueTheme } from './leagueTheme';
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

  const liveCount = useMemo(() => games.filter((g) => g.isLive).length, [games]);

  const starButton = (teamId: string | null, name: string) => {
    if (!teamId) return null;
    const favorite = isFavoriteTeam(teamId);
    return (
      <button
        type="button"
        onClick={() => toggleFavoriteTeam({ id: teamId, name })}
        aria-pressed={favorite}
        aria-label={`${favorite ? 'Remove' : 'Add'} ${name} ${favorite ? 'from' : 'to'} favorites`}
        title={favorite ? 'Remove from favorites' : 'Add to favorites'}
        className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm leading-none transition-all duration-200 ${
          favorite
            ? 'bg-amber-400/15 text-amber-300'
            : 'text-slate-600 opacity-0 hover:bg-white/10 hover:text-amber-300 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-60'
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
    const score = side === 'home' ? game.homeScore : game.awayScore;
    const other = side === 'home' ? game.awayScore : game.homeScore;
    const decided = game.state === 'post' && score !== null && other !== null && score !== other;
    const winner = decided && score > other;
    const loser = decided && score < other;
    return (
      <div className="flex items-center gap-3 py-1.5">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/10">
          {badge ? (
            <Image
              src={badge}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 object-contain drop-shadow"
              unoptimized
            />
          ) : (
            <span className="text-xs font-bold text-slate-400">{name.slice(0, 2).toUpperCase()}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => void toggleRoster(teamId, game.leagueId)}
          aria-expanded={teamId !== null && expandedTeam === teamId}
          title="View roster"
          className={`min-w-0 flex-1 truncate text-left text-[15px] tracking-tight transition-colors hover:text-white ${
            winner ? 'font-bold text-white' : loser ? 'font-medium text-slate-400' : 'font-semibold text-slate-100'
          }`}
        >
          {name}
        </button>
        {starButton(teamId, name)}
        <span
          className={`w-10 flex-none text-right text-[26px] leading-none font-extrabold tracking-tight tabular-nums ${
            game.isLive ? 'text-white' : winner ? 'text-white' : loser ? 'text-slate-500' : 'text-slate-200'
          }`}
        >
          {score ?? '–'}
        </span>
      </div>
    );
  };

  const segmented = <T extends string>(
    label: string,
    options: readonly T[],
    value: T,
    onChange: (next: T) => void,
  ) => {
    const index = options.indexOf(value);
    return (
      <div
        role="tablist"
        aria-label={label}
        className="relative grid rounded-full border border-white/10 bg-black/30 p-1 shadow-inner shadow-black/40"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        <span
          aria-hidden
          className="absolute top-1 bottom-1 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/30 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `calc(${100 / options.length}% - 4px)`,
            transform: `translateX(calc(${index * 100}% + 4px))`,
          }}
        />
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={value === option}
            onClick={() => onChange(option)}
            className={`relative z-10 rounded-full px-4 py-2 text-[13px] font-semibold capitalize transition-colors duration-200 sm:px-5 ${
              value === option ? 'text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    );
  };

  const skeletonCards = (
    <div className="grid gap-3.5" aria-busy="true" aria-label="Loading scores">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5">
          <div className="skeleton h-3 w-28 rounded-full" />
          <div className="mt-4 flex items-center gap-3">
            <div className="skeleton h-10 w-10 rounded-xl" />
            <div className="skeleton h-4 w-40 rounded-full" />
            <div className="skeleton ml-auto h-7 w-8 rounded-lg" />
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="skeleton h-10 w-10 rounded-xl" />
            <div className="skeleton h-4 w-32 rounded-full" />
            <div className="skeleton ml-auto h-7 w-8 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );

  const emptyPanel = (title: string, body: string) => (
    <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-xl ring-1 ring-white/10">
        ◌
      </div>
      <p className="font-semibold text-slate-100">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-400">{body}</p>
    </div>
  );

  return (
    <div className="relative z-10">
      {/* Sticky top bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060a13]/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2.5" aria-label="Live Sports Tracker home">
            <span className="flex items-center gap-1.5 rounded-md bg-[#ff3b57] px-1.5 py-0.5 text-[10px] font-black tracking-[0.14em] text-white">
              <span className="live-dot live-dot-white" />
              LIVE
            </span>
            <span className="text-[15px] font-extrabold tracking-tight text-white">
              Sports<span className="text-slate-400"> Tracker</span>
            </span>
          </a>
          {lastUpdated && view === 'scores' && (
            <p className="hidden items-center gap-2 text-xs text-slate-500 tabular-nums sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Updated {lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
              <span className="text-slate-600">· every {REFRESH_MS[sport] / 1000}s</span>
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        {/* Hero */}
        <div className="rise mb-9">
          <p className="mb-3 flex items-center gap-2 text-[11px] font-bold tracking-[0.22em] text-slate-400 uppercase">
            <span className="h-px w-6 bg-gradient-to-r from-violet-400 to-transparent" />
            Premier League · La Liga · NBA
          </p>
          <h1 className="text-[42px] leading-[0.98] font-black tracking-[-0.035em] text-white sm:text-6xl">
            Every score.
            <br />
            <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-orange-300 bg-clip-text text-transparent">
              One glance.
            </span>
          </h1>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium text-slate-300">
            <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
              <span className="live-dot" />
              {liveCount > 0 ? `${liveCount} live now` : 'No live games'}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 tabular-nums">
              {games.length} {sport === 'soccer' ? 'fixtures' : 'games'} in window
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 tabular-nums">
              <span className="text-amber-300">★</span> {favorites.length}{' '}
              {favorites.length === 1 ? 'favorite' : 'favorites'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {segmented('Sport', Object.keys(LEAGUES) as SportKey[], sport, (key) => {
            if (key !== sport) {
              setLoading(true);
              setError(null);
              setExpandedMatch(null);
              setSport(key);
            }
          })}
          {segmented('View', ['scores', 'standings'] as const, view, setView)}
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
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-[11px] font-bold tracking-[0.22em] text-slate-500 uppercase">
                {favoritesOnly ? 'Favorite teams' : 'Matches'}
              </h2>
              <button
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  favoritesOnly
                    ? 'border-amber-300/40 bg-amber-400/15 text-amber-200 shadow-lg shadow-amber-400/10'
                    : 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-white/20 hover:text-slate-100'
                }`}
              >
                <span className="text-amber-300">★</span> Favorites only
                {favorites.length > 0 ? ` (${favorites.length})` : ''}
              </button>
            </div>

            {loading && skeletonCards}

            {!loading && error && (
              <div
                className="rounded-3xl border border-red-400/25 bg-red-500/[0.07] px-6 py-12 text-center"
                role="alert"
              >
                <p className="font-semibold text-red-200">Scores unavailable</p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-red-200/70">{error}</p>
                <button
                  type="button"
                  onClick={() => void fetchGames(sport)}
                  className="mt-5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 transition-transform duration-200 hover:scale-[1.03] active:scale-95"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && failedLeagues.length > 0 && (
              <p
                className="mb-5 flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-amber-400/[0.08] px-4 py-3 text-sm text-amber-200"
                role="status"
              >
                <span aria-hidden>⚠</span>
                {failedLeagues.join(', ')} data is temporarily unavailable — showing the rest.
              </p>
            )}

            {!loading &&
              !error &&
              visibleGames.length === 0 &&
              (favoritesOnly
                ? emptyPanel(
                    'No favorite-team games right now',
                    'Star a team on any match card and its games will pin to the top here.',
                  )
                : emptyPanel('No games found right now', 'Check back soon — the window refreshes automatically.'))}

            <div className="grid gap-3.5">
              {visibleGames.map((game, i) => {
                const h2h = h2hCache[game.id];
                const startLabel = formatStart(game.startTime);
                const theme = leagueTheme(game.leagueId);
                return (
                  <article
                    key={game.id}
                    style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
                    className={`rise group relative overflow-hidden rounded-3xl border bg-gradient-to-b from-white/[0.055] to-white/[0.025] p-5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.95)] ${theme.border} ${
                      game.isLive ? 'border-red-400/35' : 'border-white/[0.08]'
                    }`}
                  >
                    <span aria-hidden className={`absolute inset-y-0 left-0 w-[3px] ${theme.bar} opacity-80`} />
                    <div className="mb-2 flex items-center justify-between gap-3 pl-1">
                      <span
                        className={`text-[11px] font-black tracking-[0.18em] uppercase ${theme.text}`}
                      >
                        {game.league}
                      </span>
                      {game.isLive ? (
                        <span className="flex items-center gap-2 rounded-full border border-red-400/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-black tracking-wider text-red-300 uppercase">
                          <span className="live-dot" />
                          Live{game.status ? ` · ${game.status}` : ''}
                        </span>
                      ) : (
                        <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-1 text-[11px] font-semibold text-slate-300 tabular-nums">
                          {game.state === 'pre' && startLabel
                            ? startLabel
                            : (game.status ?? 'Scheduled')}
                        </span>
                      )}
                    </div>

                    <div className="pl-1">
                      {teamRow(game, 'home')}
                      <div className="my-0.5 ml-[52px] border-t border-white/[0.06]" />
                      {teamRow(game, 'away')}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 pl-1">
                      <span className="min-w-0 truncate text-xs text-slate-500">
                        {game.venue ?? (startLabel ? `Kickoff ${startLabel}` : '')}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleMatchDetail(game)}
                        aria-expanded={expandedMatch === game.id}
                        className="flex flex-none items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.09]"
                      >
                        {expandedMatch === game.id ? 'Hide details' : 'Match details'}
                        <span
                          aria-hidden
                          className={`inline-block transition-transform duration-300 ${
                            expandedMatch === game.id ? 'rotate-180' : ''
                          }`}
                        >
                          ▾
                        </span>
                      </button>
                    </div>

                    {expandedMatch === game.id && (
                      <div className="expand-in mt-4 rounded-2xl bg-black/25 p-4 text-sm text-slate-300 ring-1 ring-white/[0.07]">
                        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
                          {startLabel && (
                            <>
                              <dt className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                                Kickoff
                              </dt>
                              <dd>{startLabel}</dd>
                            </>
                          )}
                          {game.venue && (
                            <>
                              <dt className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                                Venue
                              </dt>
                              <dd>{game.venue}</dd>
                            </>
                          )}
                          {game.round && (
                            <>
                              <dt className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                                Round
                              </dt>
                              <dd>{game.round}</dd>
                            </>
                          )}
                          <dt className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                            League
                          </dt>
                          <dd>{game.league}</dd>
                          <dt className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                            Status
                          </dt>
                          <dd>
                            {game.isLive ? `Live (${game.status ?? ''})` : (game.status ?? 'Scheduled')}
                          </dd>
                        </dl>

                        <h3 className="mt-5 mb-2 text-[11px] font-black tracking-[0.18em] text-slate-400 uppercase">
                          Head-to-head
                        </h3>
                        {h2hLoading === game.id && (
                          <div className="grid gap-2" aria-busy="true" aria-label="Loading past meetings">
                            <div className="skeleton h-4 w-3/4 rounded-full" />
                            <div className="skeleton h-4 w-1/2 rounded-full" />
                          </div>
                        )}
                        {h2hLoading !== game.id && h2hError && (
                          <p className="text-red-300" role="alert">
                            {h2hError}
                          </p>
                        )}
                        {h2hLoading !== game.id && !h2hError && h2h && (
                          <>
                            {h2h.meetings.length === 0 ? (
                              <p className="text-slate-400">No meetings yet this season.</p>
                            ) : (
                              <>
                                <p className="mb-2.5 text-xs text-slate-400">
                                  This season: {game.homeTeam} {h2h.homeWins} wins · {h2h.draws}{' '}
                                  draws · {game.awayTeam} {h2h.awayWins} wins
                                </p>
                                <ul className="grid gap-1">
                                  {h2h.meetings.map((m) => (
                                    <li
                                      key={m.id}
                                      className="flex items-baseline justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2"
                                    >
                                      <span className="min-w-0 truncate">
                                        {m.homeTeam} vs {m.awayTeam}
                                      </span>
                                      <span className="flex-none font-bold text-white tabular-nums">
                                        {m.homeScore} : {m.awayScore}
                                      </span>
                                      <span className="hidden flex-none text-xs text-slate-500 sm:block">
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
                        <div className="expand-in mt-4 rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.07]">
                          <h3 className="mb-3 text-[11px] font-black tracking-[0.18em] text-slate-400 uppercase">
                            Roster
                          </h3>
                          {rosterLoading === expandedTeam && (
                            <div className="grid grid-cols-2 gap-2.5" aria-busy="true" aria-label="Loading roster">
                              {[0, 1, 2, 3].map((n) => (
                                <div key={n}>
                                  <div className="skeleton h-4 w-24 rounded-full" />
                                  <div className="skeleton mt-1.5 h-3 w-16 rounded-full" />
                                </div>
                              ))}
                            </div>
                          )}
                          {rosterLoading !== expandedTeam && rosterError && (
                            <p className="text-sm text-red-300" role="alert">
                              {rosterError}
                            </p>
                          )}
                          {rosterLoading !== expandedTeam && !rosterError && (
                            <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 min-[420px]:grid-cols-2">
                              {(rosterCache[expandedTeam] || []).slice(0, 12).map((player) => (
                                <div key={player.id} className="flex items-baseline justify-between gap-2 text-sm">
                                  <span className="min-w-0 truncate font-medium text-slate-100">
                                    {player.name}
                                  </span>
                                  <span className="flex-none text-[11px] tracking-wide text-slate-500 uppercase">
                                    {[player.position, player.nationality].filter(Boolean).join(' · ')}
                                  </span>
                                </div>
                              ))}
                              {(rosterCache[expandedTeam] || []).length === 0 && (
                                <p className="text-sm text-slate-400">No roster data available.</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                  </article>
                );
              })}
            </div>
          </>
        )}

        <footer className="mt-14 border-t border-white/[0.06] pt-6 text-center text-xs text-slate-600">
          Scores via ESPN · refreshes automatically · star a team to pin its games
        </footer>
      </div>
    </div>
  );
}
