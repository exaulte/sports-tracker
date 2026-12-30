# Live Sports Tracker

**Live demo:** https://sports-tracker-six.vercel.app

A real-time score tracker for the Premier League, La Liga, and the NBA — live scores with team badges, league standings, favorite teams, match detail with head-to-head history, and expandable team rosters. No API key required.

## Features

- **Live scores** — soccer refreshes every 15 seconds, NBA every 60 seconds. Live games sort first with a LIVE badge and match clock, then upcoming fixtures (soonest first), then finished games (most recent first). The scoreboard window covers the nearest matchday plus the next three days, so there is always something real on screen.
- **Standings** — Scores/Standings toggle. Soccer tables show played/W/D/L, goal difference, and points, with Champions League (top 4) and relegation (bottom 3) zone highlighting. NBA standings split by Eastern/Western Conference with win%. (ESPN's standings feed carries no recent-form data, so no form dots are shown rather than invented ones.)
- **Favorite teams** — star any team in scores or standings; favorites persist in `localStorage`, pin to the top of the scores list, highlight in the table, and can be isolated with the "Favorites only" filter.
- **Match detail** — expand any game for kickoff in local time, venue, league, status, and head-to-head meetings from the current season with a win/draw summary.
- **Expandable team rosters** — click any team name to see its players with position and nationality (cached after first load).
- **Resilient data layer** — leagues are fetched in parallel with timeouts; if one league's feed fails, the rest still render and the UI names the missing league. Error state with retry, last-updated timestamp, no loading flicker on background refresh.
- **Best-effort game-history persistence** in PostgreSQL (Neon) via Prisma — if `DATABASE_URL` is unset or the DB is unreachable, scores still serve.
- **Responsive, dark-themed interface** — layered ink-navy backdrop with league color accents (Premier League purple, La Liga orange, NBA blue), sticky header, sliding segmented controls, prominent team badges with hero scores, pulsing live indicators, skeleton loading states, and reduced-motion support.

## Tech stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS 4
- **Database**: PostgreSQL (Neon), Prisma 7 with the driver-adapter pattern for serverless
- **Data source**: ESPN's unofficial API (`site.api.espn.com`) — no key needed
- **Tests**: Vitest (25 tests over the pure `lib/` logic)
- **Deployment**: Vercel

## Architecture

```
app/
  page.tsx                  server shell
  components/LiveScores.tsx client: polling, sport/view tabs, favorites, match detail, rosters
  components/Standings.tsx  league/conference tables with zone highlighting
  components/useFavorites.ts localStorage-backed favorite teams (SSR-safe)
  api/games/route.ts        parallel league scoreboards -> normalize -> sort -> persist (best-effort)
  api/standings/route.ts    league/conference tables, partial-failure tolerant
  api/match/route.ts        head-to-head derived from a team's season schedule
  api/players/route.ts      roster lookup with param validation
lib/
  leagues.ts                tracked leagues (ESPN slugs) + sport/league validation
  espn.ts                   ESPN client: scoreboard window, standings, rosters, schedules (timeout-bounded)
  games.ts                  pure logic: ESPN event normalization, dedupe, live/upcoming/finished sort
  standings.ts              pure logic: ESPN table normalization, season label, zones
  favorites.ts              favorite-team helpers: toggle/pin/filter/parse
  match.ts                  head-to-head filtering + win/draw summary
  prisma.ts                 lazy client; null when DATABASE_URL unset
prisma/schema.prisma        Game model
tests/                      Vitest suites for the pure lib/ logic
```

Pure normalization/ordering logic lives in `lib/` free of fetch/React, so it is unit-tested directly against trimmed real ESPN payloads; the API routes are thin fetch-and-normalize wrappers.

## API routes

| Route | Returns |
|---|---|
| `GET /api/games?sport=soccer\|basketball` | `{ games, failedLeagues, fetchedAt }` — games normalized to a typed shape (numeric scores, ISO start times, `state: pre/in/post`, `isLive`, venue, badges) |
| `GET /api/standings?sport=soccer\|basketball` | `{ standings, failedLeagues, season, fetchedAt }` — one table per league, two for the NBA (conferences) |
| `GET /api/players?league=eng.1&teamId=359` | `{ players }` — roster with position/nationality (ESPN team ids are league-scoped) |
| `GET /api/match?league=eng.1&homeTeamId=359&awayTeamId=363&excludeId=...` | `{ meetings, homeWins, awayWins, draws }` — current-season meetings |

Invalid params return `400`; upstream failures degrade to partial results (games/standings) or `502` with an empty payload (players/match) instead of breaking the page.

## Local setup

```bash
npm install
npm run dev
```

No API key or env vars are needed to run the app. The only optional variable:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (e.g. Neon) for game-history persistence. Without it, the app runs read-only against the live feed. See `.env.example`. |

```bash
npm test        # Vitest unit tests
npm run lint    # ESLint
npm run build   # production build (postinstall runs prisma generate)
```

## Data source notes

Scores, standings, rosters, and schedules come from ESPN's unofficial, undocumented API at `site.api.espn.com` — the same endpoints ESPN's own site uses. It needs no key and returns real live data, but it is not a supported public API: endpoints or payload shapes could change without notice, which is why every response is normalized defensively and failures degrade per-league instead of taking the page down.

This replaced TheSportsDB, whose free/demo key stopped returning data in production (every league failed, demo showed no games). A few ESPN quirks the code handles:

- Unplayed games report score `"0"` — normalized to no score until the game starts.
- Scoreboard date-range params return nothing for soccer, so the upcoming window is fetched one day at a time.
- Team-schedule scores are `{ value, displayValue }` objects, while scoreboard scores are strings.
- NBA standings entries arrive unsorted and carry a misleading negative `points` stat; rows are ordered by `playoffSeed` and that stat is not surfaced.
- There is no head-to-head endpoint, so meetings are derived from a team's current-season schedule — history is limited to this season, and the UI says so.
- Standings carry no recent-form data, so form is left empty rather than fabricated.

Rosters are bio-level data (position, nationality), not live in-game statistics.

## Roadmap

- Form/trend analytics computed from persisted history (not just the feed)
- Match detail with scorers/events where the feed provides them
- Kickoff countdowns and score-change highlighting
- More leagues (config-only change in `lib/leagues.ts`)
- CI workflow running lint + tests + build

## License

MIT — see [LICENSE](LICENSE).
