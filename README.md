# Live Sports Tracker

A real-time score tracker for soccer and basketball — Premier League, La Liga, and the NBA — with live scores, match status, and expandable team rosters.

## Features

- **Live scores** for Premier League and La Liga, refreshed every 15 seconds; NBA every 60 seconds. Live games sort first and carry a LIVE badge.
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
  components/LiveScores.tsx client: polling, sport tabs, rosters
  api/games/route.ts        parallel league fetch -> normalize -> sort -> persist (best-effort)
  api/players/route.ts      roster lookup with param validation
lib/
  leagues.ts                tracked leagues + sport validation
  games.ts                  pure logic: normalize, dedupe, live-first sort, grouping (unit-tested)
  sportsdb.ts               TheSportsDB client (timeout, typed responses)
  prisma.ts                 lazy client; null when DATABASE_URL unset
prisma/schema.prisma        Game model
tests/games.test.ts         Vitest suite for lib/games.ts
```

`GET /api/games?sport=soccer|basketball` returns `{ games, failedLeagues, fetchedAt }` with games normalized to a typed shape (numeric scores, ISO start times, `isLive` flag) instead of raw feed payloads.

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

Live in-game data availability varies by sport and league on TheSportsDB's free tier. Soccer coverage is generally reliable; basketball live scores are less consistent, so the app falls back to scheduled/upcoming games when no live scores are available. Rosters are static bio-level data, not live in-game statistics.

## Live demo

Not currently deployed with a public URL. The app is Vercel-ready (set `DATABASE_URL` there to enable persistence) — demo link will be added once deployed.

## Roadmap

- League standings and recent-form (W/D/L) analytics from persisted history
- Match detail view with scorers/events where the feed provides them
- More leagues (config-only change in `lib/leagues.ts`)
- CI workflow running lint + tests + build

## License

MIT — see [LICENSE](LICENSE).
