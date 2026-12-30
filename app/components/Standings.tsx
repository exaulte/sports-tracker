'use client';
import Image from 'next/image';
import type { SportKey } from '../../lib/leagues';
import { zoneForPosition, type FormResult, type LeagueStandings } from '../../lib/standings';
import type { FavoriteTeam } from '../../lib/favorites';

interface StandingsProps {
  sport: SportKey;
  standings: LeagueStandings[];
  failedLeagues: string[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  isFavorite: (teamId: string | null) => boolean;
  onToggleFavorite: (team: FavoriteTeam) => void;
}

const FORM_STYLES: Record<FormResult, string> = {
  W: 'bg-emerald-500/80 text-white',
  D: 'bg-zinc-500/80 text-white',
  L: 'bg-red-500/80 text-white',
};

function FormDots({ form }: { form: FormResult[] }) {
  if (form.length === 0) return <span className="text-zinc-600">—</span>;
  return (
    <span className="inline-flex gap-1" aria-label={`Recent form: ${form.join(', ')}`}>
      {form.map((result, i) => (
        <span
          key={i}
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${FORM_STYLES[result]}`}
        >
          {result}
        </span>
      ))}
    </span>
  );
}

export default function Standings({
  sport,
  standings,
  failedLeagues,
  loading,
  error,
  onRetry,
  isFavorite,
  onToggleFavorite,
}: StandingsProps) {
  if (loading) return <p className="text-center text-zinc-400 animate-pulse">Loading standings...</p>;

  if (error) {
    return (
      <div className="text-center" role="alert">
        <p className="text-red-300">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-5 py-2 rounded-full bg-white/10 text-white text-sm hover:bg-white/20 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      {failedLeagues.length > 0 && (
        <p className="text-center text-amber-300/90 text-sm" role="status">
          {failedLeagues.join(', ')} standings are temporarily unavailable — showing the rest.
        </p>
      )}
      {standings.length === 0 && failedLeagues.length === 0 && (
        <p className="text-center text-zinc-400">No standings available right now.</p>
      )}
      {standings.map((table) => {
        const showForm = table.rows.some((row) => row.form.length > 0);
        return (
        <section key={`${table.leagueId}-${table.league}`} aria-label={`${table.league} standings`}>
          <h2 className="text-lg font-bold text-white mb-1">{table.league}</h2>
          <p className="text-xs text-zinc-500 mb-3">{table.season} season</p>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm">
            <table className="w-full text-sm text-zinc-200">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-zinc-500 border-b border-white/10">
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-2 py-2 font-medium text-right">P</th>
                  <th className="px-2 py-2 font-medium text-right">W</th>
                  {sport === 'soccer' && <th className="px-2 py-2 font-medium text-right">D</th>}
                  <th className="px-2 py-2 font-medium text-right">L</th>
                  {sport === 'soccer' ? (
                    <>
                      <th className="px-2 py-2 font-medium text-right">GD</th>
                      <th className="px-2 py-2 font-medium text-right">Pts</th>
                    </>
                  ) : (
                    <th className="px-2 py-2 font-medium text-right">Win%</th>
                  )}
                  {showForm && <th className="px-3 py-2 font-medium">Form</th>}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => {
                  const zone = zoneForPosition(sport, row.position, table.rows.length);
                  const favorite = isFavorite(row.teamId);
                  return (
                    <tr
                      key={`${table.leagueId}-${row.teamId ?? row.team}`}
                      className={`border-b border-white/5 last:border-0 ${
                        favorite ? 'bg-amber-400/10' : ''
                      }`}
                    >
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block border-l-4 pl-2 tabular-nums ${
                            zone === 'champions'
                              ? 'border-blue-400'
                              : zone === 'relegation'
                                ? 'border-red-500'
                                : 'border-transparent'
                          }`}
                        >
                          {row.position}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2">
                          {row.badge && (
                            <Image
                              src={row.badge}
                              alt=""
                              width={20}
                              height={20}
                              className="h-5 w-5 object-contain"
                              unoptimized
                            />
                          )}
                          <span className="font-medium text-white">{row.team}</span>
                          {row.teamId && (
                            <button
                              type="button"
                              onClick={() => onToggleFavorite({ id: row.teamId!, name: row.team })}
                              aria-pressed={favorite}
                              aria-label={`${favorite ? 'Remove' : 'Add'} ${row.team} ${
                                favorite ? 'from' : 'to'
                              } favorites`}
                              className={`text-base leading-none transition-colors ${
                                favorite ? 'text-amber-300' : 'text-zinc-600 hover:text-amber-300'
                              }`}
                            >
                              {favorite ? '★' : '☆'}
                            </button>
                          )}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{row.played ?? '–'}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{row.wins ?? '–'}</td>
                      {sport === 'soccer' && (
                        <td className="px-2 py-2 text-right tabular-nums">{row.draws ?? '–'}</td>
                      )}
                      <td className="px-2 py-2 text-right tabular-nums">{row.losses ?? '–'}</td>
                      {sport === 'soccer' ? (
                        <>
                          <td className="px-2 py-2 text-right tabular-nums">
                            {row.goalDifference === null
                              ? '–'
                              : row.goalDifference > 0
                                ? `+${row.goalDifference}`
                                : row.goalDifference}
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-white tabular-nums">
                            {row.points ?? '–'}
                          </td>
                        </>
                      ) : (
                        <td className="px-2 py-2 text-right tabular-nums">
                          {row.winPct === null ? '–' : row.winPct.toFixed(3).replace(/^0/, '')}
                        </td>
                      )}
                      {showForm && (
                        <td className="px-3 py-2">
                          <FormDots form={row.form} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {sport === 'soccer' && table.rows.length >= 8 && (
            <p className="mt-2 flex gap-4 text-xs text-zinc-500">
              <span>
                <span className="mr-1 inline-block h-3 w-1 bg-blue-400 align-middle" />
                Champions League places
              </span>
              <span>
                <span className="mr-1 inline-block h-3 w-1 bg-red-500 align-middle" />
                Relegation zone
              </span>
            </p>
          )}
        </section>
        );
      })}
    </div>
  );
}
