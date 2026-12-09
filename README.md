# StreamFooty

A football streaming & live community platform — live matches, authorized
streaming sources, real-time match chat, fixtures, standings, and user accounts.

## Stack

| Layer    | Tech                                                        |
| -------- | ----------------------------------------------------------- |
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS v4, TanStack Query, Zustand, hls.js, socket.io-client |
| Backend  | NestJS 11, TypeScript, Prisma ORM, Passport JWT            |
| Realtime | Socket.IO (NestJS gateway, `/chat` namespace)              |
| Data     | PostgreSQL 16, Redis (optional cache)                      |
| Infra    | pnpm workspaces monorepo, Docker Compose for local services |

## Repository layout

```
apps/
  web/    Next.js frontend (port 3000)
  api/    NestJS backend    (port 4000, routes under /api)
packages/
  shared/ Shared domain types (fixtures, providers, chat)
docker-compose.yml   Postgres + Redis for local dev
```

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Start Postgres & Redis
cp .env.example .env          # then edit values
docker compose up -d

# 3. Configure env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Create the database schema
pnpm db:migrate               # prisma migrate dev

# 5. Run everything
pnpm dev                      # web :3000 + api :4000 in parallel
```

Or run services individually: `pnpm dev:web` / `pnpm dev:api`.

## Environment variables

See `.env.example` (root) — it documents every variable:

- **Core:** `DATABASE_URL`, `REDIS_URL`, `API_PORT`, `WEB_PORT`
- **Auth:** `AUTH_SECRET`, `ADMIN_EMAILS`
- **Football providers:** `API_FOOTBALL_KEY`, `SPORTMONKS_API_KEY`,
  `FOOTBALL_DATA_API_KEY`, `THESPORTSDB_API_KEY`
- **Streaming:** `STREAMING_PROVIDER_API_KEY`, `ALLOWED_STREAM_ORIGINS`
- **Payments:** `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_CURRENCY`
- **Email:** `SMTP_*` (optional)

Only providers with valid keys are activated. Keys are read server-side only —
never exposed to the frontend bundle.

## API surface (prefix `/api`)

| Endpoint | Description |
| --- | --- |
| `GET /health` | Liveness + DB status |
| `POST /auth/register` `POST /auth/login` `GET /auth/me` | JWT auth (bcrypt) |
| `GET /football/fixtures` `/live` `/matches/:id` `/search` `/providers` | Provider-aggregated football data |
| `GET /football/competitions/:id/standings` `/teams` | Standings & squads |
| `GET /matches` `/live` `/:id` `/:id/streams` | DB-backed matches (falls back to providers) |
| `POST /matches/sync?date=YYYY-MM-DD` | Sync provider fixtures into DB (admin/mod) |
| `GET/POST/PATCH/DELETE /streaming/sources` | Stream source management (admin) |
| `GET /streaming/fixtures/:ref/sources` | Public active sources for a match |
| `GET /chat/matches/:ref/history` | Chat history |
| `WS /chat` | Socket.IO: `join`, `message`, `reaction`, `typing` |
| `GET/POST/DELETE /users/me/*` | Profile, favourites, watch history, notifications |

## How data flows

1. **Providers** (`apps/api/src/football/providers/`) implement the common
   `FootballDataProvider` interface and normalize responses to canonical types.
2. **FootballService** queries all healthy providers in parallel, dedupes
   fixtures (same teams + kickoff), tracks provider availability, and fails
   over automatically.
3. **MatchSyncService** (`POST /matches/sync`) persists fixtures, teams and
   competitions into Postgres so they can own streaming sources, chat rooms,
   favourites and watch history. Fixtures carry a canonical `ref`
   (e.g. `apif-12345`) used across the app.
4. Read endpoints serve the DB first and transparently fall back to provider
   aggregation when the DB is empty or unreachable.

## Streaming

- `StreamingSource` rows attach to fixtures with type `HLS | DASH | EMBED |
  EXTERNAL`, priority, language, quality, region, access tier (`FREE`,
  `PREMIUM`, `PPV`) and attribution.
- The web player (`components/video-player.tsx`) uses hls.js with adaptive
  bitrate, quality selection, reconnect and native-HLS fallback. Embed/external
  sources render a "Watch on provider" action — the platform never bypasses
  DRM, auth, or geo-restrictions.
- Admins manage sources via `POST/PATCH/DELETE /api/streaming/sources`.

## Chat

- Every match gets a room (`match:<fixtureRef>`) on the `/chat` namespace.
- JWT-authenticated users chat as themselves; guests get ephemeral names.
- Features: history persistence in Postgres, quick reactions, typing
  indicators, online counts, rate limiting, slow mode, room lock, bans,
  message reports and moderator deletion.

## Development phases status

- [x] **P1 Foundation** — monorepo, NestJS + Next.js, Prisma schema (30+
      models), JWT auth, app shell, dark UI.
- [x] **P2 Football data** — provider interface + API-Football &
      football-data.org implementations, Sportmonks/TheSportsDB stubs,
      aggregation, dedup, failover, match sync, standings.
- [x] **P3 Streaming** — source model, admin CRUD, public source listing,
      hls.js player with quality selection and source switching.
- [x] **P4 Chat** — Socket.IO gateway, rooms per match, persistence,
      reactions, typing, rate limits, moderation primitives.
- [ ] **P5 UX** — favourites UI, notifications delivery, search polish,
      watch history UI, Google auth.
- [ ] **P6 Monetization** — Paystack checkout/webhooks, subscription gating,
      ads.
- [ ] **P7 Admin/Prod** — admin dashboard UI, provider health dashboard,
      Redis caching, tests, deployment.

## Tests & verification

```bash
pnpm --filter api test      # vitest (provider aggregation/dedup)
pnpm typecheck              # all workspaces
pnpm build                  # production builds
```

## Deployment

- **Web:** Vercel — set `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`.
- **API:** Docker (`node dist/main.js` after `pnpm build` + `prisma migrate deploy`).
- **DB:** managed Postgres; run `pnpm db:deploy` on release.
- **Redis:** optional; wire into a cache module when enabled.

## Responsible streaming

All streams must be licensed or otherwise authorized. The platform provides
attribution fields and never scrapes or redistributes unauthorized broadcasts.
