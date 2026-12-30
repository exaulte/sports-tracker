/**
 * Per-league accent colors, as complete Tailwind class strings (so the
 * compiler sees them). Premier League purple, La Liga orange, NBA red/blue.
 */
export interface LeagueTheme {
  /** Accent text (league micro-labels). */
  text: string;
  /** Solid accent bar / edge. */
  bar: string;
  /** Soft tinted background for chips and tiles. */
  soft: string;
  /** Border tint on hover / live cards. */
  border: string;
  /** Gradient stops for hero/wordmark accents. */
  gradient: string;
}

const THEMES: Record<string, LeagueTheme> = {
  'eng.1': {
    text: 'text-violet-300',
    bar: 'bg-violet-400',
    soft: 'bg-violet-400/10',
    border: 'hover:border-violet-300/40',
    gradient: 'from-violet-400 to-fuchsia-400',
  },
  'esp.1': {
    text: 'text-orange-300',
    bar: 'bg-orange-400',
    soft: 'bg-orange-400/10',
    border: 'hover:border-orange-300/40',
    gradient: 'from-orange-400 to-rose-400',
  },
  nba: {
    text: 'text-sky-300',
    bar: 'bg-sky-400',
    soft: 'bg-sky-400/10',
    border: 'hover:border-sky-300/40',
    gradient: 'from-sky-400 to-blue-500',
  },
};

const FALLBACK: LeagueTheme = {
  text: 'text-slate-300',
  bar: 'bg-slate-400',
  soft: 'bg-slate-400/10',
  border: 'hover:border-slate-300/40',
  gradient: 'from-slate-300 to-slate-400',
};

export function leagueTheme(leagueId: string | null | undefined): LeagueTheme {
  return (leagueId && THEMES[leagueId]) || FALLBACK;
}
