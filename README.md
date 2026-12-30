# Live Sports Tracker

A real-time score tracker for soccer and basketball — Premier League, La Liga, and the NBA — with live scores, standings, favorite teams, match detail, and expandable team rosters.

**Live demo:** https://sports-tracker-six.vercel.app

## Features

- **Live scores** for Premier League and La Liga, refreshed every 15 seconds; NBA every 60 seconds. Live games sort first and carry a LIVE badge, with team badges when the feed provides them.
- **Feed fallback chain** — live scores appear to be premium-only on TheSportsDB's free/demo key, so each league falls back live → upcoming fixtures → recent results, and is only reported unavailable if every source fails.
- **Standings + form** — Scores/Standings toggle; league tables with W/D/L form dots, Champions League / relegation zone highlighting (soccer), and win% (NBA).
- **Favorite teams** — star any team in scores or standings; favorites persist in localStorage, pin to the top of the scores list, highlight in the table, and can be isolated with the "Favorites only" filter.
- **Match detail** — expand any game for kickoff (local time), venue, round, and head-to-head history (last meetings + win/draw summary).
- **Expandable team rosters** — click any team name to see its players (cached after first load).
- **Resilient data layer** — leagues are fetched in parallel with timeouts; if one league's feed fails, the rest still render and the UI says which league is missing. Error state with retry, last-updated timestamp, no loading flicker on background refresh.
- **Persistent game history** in PostgreSQL (Neon) via Prisma — best-effort: if `DATABASE_URL` is unset or the DB is unreachable, scores still serve.
- **Responsive, dark-themed interface** with gradient accents and a soft ambient cursor glow.

## Tech stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Database**: PostgreSQL (Neon), Prisma 7 with the driver-adapter pattern for serverless
- **Data source**: TheSportsDB API
- **Styling**: Tailwind CSS 4
- **Tests**: Vitest

## Architecture

```
app/
  page.tsx                  server shell
  components/LiveScores.tsx client: polling, sport/view tabs, favorites, match detail, rosters
  components/Standings.tsx  league tables with form dots + zone highlighting
  components/useFavorites.ts localStorage-backed favorite teams (SSR-safe)
  api/games/route.ts        parallel league fetch with fallback chain -> normalize -> persist (best-effort)
  api/standings/route.ts    league tables for the current season, partial-failure tolerant
  api/match/route.ts        head-to-head history for a fixture
  api/players/route.ts      roster lookup with param validation
lib/
  leagues.ts                tracked leagues + sport validation
  games.ts                  pure logic: normalize, dedupe, live-first sort, grouping (unit-tested)
  standings.ts              season derivation, table normalization, form parsing, zones (unit-tested)
  favorites.ts              favorite-team helpers: toggle/pin/filter/parse (unit-tested)
  match.ts                  head-to-head parsing + win/draw summary (unit-tested)
  feed.ts                   live -> upcoming -> recent fallback chain (unit-tested)
  sportsdb.ts               TheSportsDB client (timeout, typed responses)
  prisma.ts                 lazy client; null when DATABASE_URL unset
prisma/schema.prisma        Game model
tests/                      Vitest suites for the pure lib/ logic (33 tests)
```

`GET /api/games?sport=soccer|basketball` returns `{ games, failedLeagues, sources, fetchedAt }` with games normalized to a typed shape (numeric scores, ISO start times, `isLive` flag, venue/round/badges) instead of raw feed payloads; `sources` names which feed (live/upcoming/recent) served each league. `GET /api/standings?sport=...` returns `{ standings, failedLeagues, season, fetchedAt }`. `GET /api/match?home=...&away=...&excludeId=...` returns head-to-head `{ meetings, homeWins, awayWins, draws }`.

## Local setup

```bash
npm install
cp .env.example .env   # optional — see below
npm run dev
```

Environment variables (both optional):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string for game-history persistence. Without it, the app runs read-only against the live feed. |
| `SPORTS_API_KEY` | TheSportsDB key. Defaults to the public free-tier demo key. |

```bash
npm test        # Vitest unit tests
npm run lint    # ESLint
npm run build   # production build (no env vars needed; postinstall runs prisma generate)
```

## Data notes

Live in-game data availability varies by sport and league on TheSportsDB's free tier. In production the live-scores endpoint failed for every league on the demo key (it appears to be premium-only), which is why the fallback chain exists: upcoming fixtures, then recent results, so the app always shows something real. Standings use `lookuptable.php` with a derived season label (soccer from August, NBA from October, e.g. `2026-2027`); form dots render only when the feed provides `strForm` — never invented. Head-to-head uses `searchevents.php` (`TeamA_vs_TeamB`, both orderings merged). Rosters are static bio-level data, not live in-game statistics.

## Live demo

https://sports-tracker-six.vercel.app — deployed on Vercel. Persistence is best-effort: set `DATABASE_URL` there to enable game-history storage.

## Roadmap

- Form/trend analytics computed from persisted history (not just the feed)
- Match detail with scorers/events where the feed provides them
- Kickoff countdowns and score-change highlighting
- More leagues (config-only change in `lib/leagues.ts`)
- CI workflow running lint + tests + build

## License

MIT — see [LICENSE](LICENSE).
