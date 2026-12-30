'use client';
import Image from 'next/image';
import type { SportKey } from '../../lib/leagues';
import { zoneForPosition, type FormResult, type LeagueStandings } from '../../lib/standings';
import type { FavoriteTeam } from '../../lib/favorites';
import { leagueTheme } from './leagueTheme';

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
  W: 'bg-emerald-500 text-white shadow-emerald-500/40',
  D: 'bg-slate-500 text-white shadow-slate-500/40',
  L: 'bg-rose-500 text-white shadow-rose-500/40',
};

function FormDots({ form }: { form: FormResult[] }) {
  if (form.length === 0) return <span className="text-slate-600">—</span>;
  return (
    <span className="inline-flex gap-1" aria-label={`Recent form: ${form.join(', ')}`}>
      {form.map((result, i) => (
        <span
          key={i}
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black shadow-md ${FORM_STYLES[result]}`}
        >
          {result}
        </span>
      ))}
    </span>
  );
}

const thClass =
  'sticky top-0 z-10 bg-[#0b1220] px-2 py-3 text-[10px] font-black tracking-[0.16em] text-slate-500 uppercase';
const tdNum = 'px-2 py-2.5 text-right text-slate-300 tabular-nums';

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
  if (loading) {
    return (
      <div
        className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5"
        aria-busy="true"
        aria-label="Loading standings"
      >
        <div className="skeleton h-5 w-44 rounded-full" />
        <div className="skeleton mt-2 h-3 w-24 rounded-full" />
        <div className="mt-6 grid gap-3">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="skeleton h-6 w-6 rounded-full" />
              <div className="skeleton h-6 w-6 rounded-md" />
              <div className="skeleton h-4 w-36 rounded-full" />
              <div className="skeleton ml-auto h-4 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-3xl border border-red-400/25 bg-red-500/[0.07] px-6 py-12 text-center"
        role="alert"
      >
        <p className="font-semibold text-red-200">Standings unavailable</p>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-red-200/70">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 transition-transform duration-200 hover:scale-[1.03] active:scale-95"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-10">
      {failedLeagues.length > 0 && (
        <p
          className="flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-amber-400/[0.08] px-4 py-3 text-sm text-amber-200"
          role="status"
        >
          <span aria-hidden>⚠</span>
          {failedLeagues.join(', ')} standings are temporarily unavailable — showing the rest.
        </p>
      )}
      {standings.length === 0 && failedLeagues.length === 0 && (
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
          <p className="font-semibold text-slate-100">No standings available right now</p>
          <p className="mt-1.5 text-sm text-slate-400">Check back soon — tables refresh with the scores.</p>
        </div>
      )}
      {standings.map((table, tableIndex) => {
        const showForm = table.rows.some((row) => row.form.length > 0);
        const theme = leagueTheme(table.leagueId);
        return (
          <section
            key={`${table.leagueId}-${table.league}`}
            aria-label={`${table.league} standings`}
            className="rise"
            style={{ animationDelay: `${tableIndex * 70}ms` }}
          >
            <div className="mb-3.5 flex items-end justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-white">
                  <span aria-hidden className={`h-6 w-1.5 rounded-full ${theme.bar}`} />
                  {table.league}
                </h2>
                <p className="mt-1 pl-4 text-xs font-medium tracking-wide text-slate-500 uppercase">
                  {table.season} season
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${theme.soft} ${theme.text}`}
              >
                {table.rows.length} teams
              </span>
            </div>

            <div className="max-h-[72vh] overflow-auto rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.02] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)]">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className={`${thClass} pr-1 pl-4`}>#</th>
                    <th className={`${thClass} px-3`}>Team</th>
                    <th className={`${thClass} text-right`}>P</th>
                    <th className={`${thClass} text-right`}>W</th>
                    {sport === 'soccer' && <th className={`${thClass} text-right`}>D</th>}
                    <th className={`${thClass} text-right`}>L</th>
                    {sport === 'soccer' ? (
                      <>
                        <th className={`${thClass} text-right`}>GD</th>
                        <th className={`${thClass} pr-4 text-right`}>Pts</th>
                      </>
                    ) : (
                      <th className={`${thClass} pr-4 text-right`}>Win%</th>
                    )}
                    {showForm && <th className={`${thClass} pr-4 pl-3`}>Form</th>}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, i) => {
                    const zone = zoneForPosition(sport, row.position, table.rows.length);
                    const favorite = isFavorite(row.teamId);
                    return (
                      <tr
                        key={`${table.leagueId}-${row.teamId ?? row.team}`}
                        className={`group border-b border-white/[0.045] transition-colors last:border-0 hover:bg-white/[0.055] ${
                          favorite
                            ? 'bg-amber-400/[0.09] hover:bg-amber-400/[0.13]'
                            : i % 2 === 1
                              ? 'bg-white/[0.018]'
                              : ''
                        }`}
                      >
                        <td className="relative py-2.5 pr-1 pl-4">
                          <span
                            aria-hidden
                            className={`absolute inset-y-1.5 left-0 w-[3px] rounded-full ${
                              zone === 'champions'
                                ? 'bg-sky-400'
                                : zone === 'relegation'
                                  ? 'bg-rose-500'
                                  : 'bg-transparent'
                            }`}
                          />
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                              row.position === 1
                                ? 'bg-amber-400 text-slate-900 shadow-md shadow-amber-400/30'
                                : zone === 'champions'
                                  ? 'bg-sky-400/15 text-sky-300'
                                  : zone === 'relegation'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-white/[0.06] text-slate-400'
                            }`}
                          >
                            {row.position}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/10">
                              {row.badge ? (
                                <Image
                                  src={row.badge}
                                  alt=""
                                  width={20}
                                  height={20}
                                  className="h-5 w-5 object-contain"
                                  unoptimized
                                />
                              ) : (
                                <span className="text-[9px] font-bold text-slate-400">
                                  {row.team.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </span>
                            <span
                              className={`truncate tracking-tight ${
                                row.position === 1
                                  ? 'font-bold text-white'
                                  : 'font-medium text-slate-100'
                              }`}
                            >
                              {row.team}
                            </span>
                            {row.teamId && (
                              <button
                                type="button"
                                onClick={() => onToggleFavorite({ id: row.teamId!, name: row.team })}
                                aria-pressed={favorite}
                                aria-label={`${favorite ? 'Remove' : 'Add'} ${row.team} ${
                                  favorite ? 'from' : 'to'
                                } favorites`}
                                title={favorite ? 'Remove from favorites' : 'Add to favorites'}
                                className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-[13px] leading-none transition-all duration-200 ${
                                  favorite
                                    ? 'bg-amber-400/15 text-amber-300'
                                    : 'text-slate-600 opacity-0 hover:bg-white/10 hover:text-amber-300 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-60'
                                }`}
                              >
                                {favorite ? '★' : '☆'}
                              </button>
                            )}
                          </span>
                        </td>
                        <td className={tdNum}>{row.played ?? '–'}</td>
                        <td className={tdNum}>{row.wins ?? '–'}</td>
                        {sport === 'soccer' && <td className={tdNum}>{row.draws ?? '–'}</td>}
                        <td className={tdNum}>{row.losses ?? '–'}</td>
                        {sport === 'soccer' ? (
                          <>
                            <td className={tdNum}>
                              {row.goalDifference === null
                                ? '–'
                                : row.goalDifference > 0
                                  ? `+${row.goalDifference}`
                                  : row.goalDifference}
                            </td>
                            <td className="py-2.5 pr-4 text-right">
                              <span className="inline-block min-w-9 rounded-lg bg-white/[0.07] px-2 py-0.5 font-extrabold text-white tabular-nums ring-1 ring-white/10">
                                {row.points ?? '–'}
                              </span>
                            </td>
                          </>
                        ) : (
                          <td className="py-2.5 pr-4 text-right font-bold text-white tabular-nums">
                            {row.winPct === null ? '–' : row.winPct.toFixed(3).replace(/^0/, '')}
                          </td>
                        )}
                        {showForm && (
                          <td className="py-2.5 pr-4 pl-3">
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
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 pl-1 text-xs text-slate-500">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-1 rounded-full bg-sky-400" />
                  Champions League places
                </span>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-1 rounded-full bg-rose-500" />
                  Relegation zone
                </span>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-900">
                    1
                  </span>
                  League leaders
                </span>
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
