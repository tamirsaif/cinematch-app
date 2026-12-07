<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# CineMatch: instructions for coding agents

Read this file first, then `HANDOFF.md` (current state, known issues, decisions) and
`ROADMAP.md` (what to do next). Deeper references: `docs/PROJECT.md` (the original
brief, authoritative for scope), `docs/ARCHITECTURE.md` (architecture + decisions log),
`docs/ALGORITHMS.md` (formulas), `docs/DESIGN.md` (UI direction), `docs/SETUP.md`
(accounts and deployment).

## What this is

CineMatch is a social film diary: users log and rate films, get a "taste portrait",
explainable content-based recommendations, and a taste-compatibility score with other
users, with public/private accounts enforced on the server. It is a non-commercial
portfolio project that demonstrates software engineering (architecture, privacy enforcement, tests) and ML/AI-style work
(hand-written, documented, evaluated algorithms). Live at
https://cinematch-ivory-six.vercel.app (Vercel, auto-deploys from `main` of the GitHub
repo `tamirsaif/cinematch`).

## Stack

- Next.js 16.4 (App Router, React 19.3, TypeScript, Turbopack), server components and
  server actions. **Cache Components is deliberately OFF.**
- Tailwind CSS v4 with design tokens in `src/app/globals.css` (`@theme`). No UI library.
- PostgreSQL on Supabase, accessed only through **Prisma 7** with the `@prisma/adapter-pg`
  driver adapter. Generated client lives in `src/generated/prisma` (gitignored; created
  by `prisma generate`, which runs on `postinstall` and `build`).
- Supabase Auth (email + password; Google implemented but switched off) via
  `@supabase/ssr`; Supabase Storage for avatars.
- TMDB v3 API (Read Access Token, server only) for film data.
- zod 4 for all input validation. Vitest 5 for tests. Prettier with the Tailwind plugin.
- Python (standard library only) for the offline recommender evaluation in `notebooks/`.

## Directory map

```
src/app/            routes. Pages are thin: they call services, render components.
  (auth)/           login, signup, forgot/reset password, check-email + server actions
  auth/             /auth/callback (PKCE code) and /auth/confirm (token_hash) handlers
  api/health        health check + daily cron target (prunes TMDB cache with CRON_SECRET)
  api/search        instant-search JSON endpoint (rate limited per IP)
  movies/[id]       film page + its server actions
  u/[username]      profile layout + tabs (films, reviews, watchlist, followers,
                    following, compatibility)
  home, discover, search, settings, requests, onboarding, about
src/components/     reusable UI. NEVER imports from src/server or the database.
src/server/
  db.ts             Prisma client singleton
  auth/session.ts   getSessionUser / getViewerState / getViewer / requireViewer
  access/           THE privacy policy: policy.ts (pure) + index.ts (loaders, Prisma filters)
  services/         business logic (diary, movies, profile-view, follows, settings,
                    taste, recommendations, compatibility, activity, users, showcase)
  tmdb/             client.ts (HTTP, concurrency cap, 429 retry), cache.ts (DB cache),
                    store.ts (writes a TMDB movie; no server-only, reused by the seed),
                    mappers.ts (pure), lists.ts (search/discover/trending; fetch-cached)
  supabase/         request-scoped auth client + service-role admin client
  actions.ts        withViewer(): auth + rate limit + error mapping for server actions
src/algorithms/     PURE functions: features, taste, recommend, compatibility, stats, math
src/lib/            zod schemas, formatting, env, rate limiter, image loader (client-safe)
src/proxy.ts        Next 16 "proxy" (ex-middleware): ONLY refreshes the Supabase session
prisma/             schema.prisma, migrations/ (incl. hand-written RLS migration), seed.ts
tests/unit          pure tests;  tests/integration  services against PGlite (in-process PG)
notebooks/          evaluate_recommender.py (MovieLens or --synthetic)
docs/               brief, architecture, algorithms, design, setup
```

## Hard rules (do not break these)

1. **Privacy is enforced in `src/server/access/` and nowhere else.** Any service that
   returns another user's data must resolve access first (`getProfileAccess` /
   `loadProfile`) or filter with `visibleProfileWhere(viewerId)`. Lists of people use
   `minimalProfileSelect` only. Never rely on hiding things in the UI. Compatibility must
   check access _before_ loading the other user's diary (an integration test asserts this).
2. **The browser never queries tables.** All data access is server code via Prisma.
   Every `public` table has RLS enabled with no policies (deny-all for `anon` /
   `authenticated`). **Every new table needs a migration that enables RLS**;
   `tests/integration/schema.test.ts` fails otherwise.
3. **`src/algorithms/` imports nothing from `src/server/`, Prisma or the network.**
   Plain data in, plain data out, every result carries human-readable reasons.
4. Pages and components do not touch Prisma; pages call services. Components never
   import from `src/server`.
5. **Validate every client input with zod on the server.** Server actions return
   `ActionResult` (`src/lib/action-result.ts`); wrap viewer actions in `withViewer`.
   The user id always comes from the session, never from the client.
6. Files under `src/server/` start with `import "server-only"` (except `tmdb/store.ts`,
   which the seed script imports). Secrets (`SUPABASE_SERVICE_ROLE_KEY`,
   `TMDB_READ_ACCESS_TOKEN`, `CRON_SECRET`) are read only there. Only `NEXT_PUBLIC_*`
   values may reach the browser.
7. **Never commit secrets.** `.env*` is gitignored except `.env.example`. Real values live
   only in `.env.local` (local) and Vercel's Environment Variables. Never print them.
8. TMDB: images load from TMDB's CDN (never stored by us); cached data must not be kept
   longer than 6 months; attribution (logo + notice) must stay in the footer and on
   `/about`; TMDB content must not be used to train/validate ML models (that's why the
   evaluation uses MovieLens).

## Conventions

- TypeScript strict. Path alias `@/` → `src/`. Prettier (`npm run format`), print width 100.
- React-compiler lint rules are on: do not call `setState` synchronously inside
  `useEffect`; derive values during render or set state in event handlers.
- Comments explain _why_, especially in algorithms and the access policy.
- UI: use the design tokens (`bg-stage`, `bg-surface*`, `text-ink/muted/subtle`,
  `accent`, `cool`, `font-display`, `.eyebrow`, `.skeleton`, `.field`) and existing
  components (`Poster`, `MovieCard`, `MovieGrid`, `MovieRail`, `Avatar`, `Button` /
  `LinkButton`, `FadeImage`, `Container`, `SectionHeading`, `EmptyState`). Amber is for
  one primary thing per view. Respect `prefers-reduced-motion` (handled globally).
- Next 16 specifics: `params`/`searchParams` are Promises; use global `PageProps<"/route">`
  / `LayoutProps` types (generated by `next typegen`); `proxy.ts` not `middleware.ts`.
- Pagination: cursor-based for our lists, TMDB page numbers for TMDB lists.
- Record any non-obvious decision in the decisions log at the bottom of
  `docs/ARCHITECTURE.md`; formula changes go in `docs/ALGORITHMS.md`.
- Commit in small steps with clear messages; `main` deploys to production on push.

## Commands

```bash
npm install            # also runs prisma generate
npm run dev            # http://localhost:3000 (needs .env.local)
npm run build          # prisma generate && next build
npm run lint
npm run typecheck      # next typegen && tsc --noEmit
npm test               # unit + integration (PGlite); needs no accounts or env vars
npm run format
npm run db:deploy      # apply migrations to the database in DIRECT_URL (run manually)
npm run db:migrate     # create a new migration in development
npm run db:seed        # ~130 TMDB films + 12 demo users; needs DB + TMDB token
python3 notebooks/evaluate_recommender.py --synthetic
```

Before pushing: `npm run lint && npm run typecheck && npm test && npm run build`.

## Gotchas that have bitten before

- **Turbopack dev sometimes serves a stale route** after edits (HTML missing changes,
  no error). Restart `npm run dev`. `next.config.ts` changes always need a restart.
- npm 11 blocks install scripts unless allowed: `package.json` has an `allowScripts`
  block for `esbuild`, `prisma`, `@prisma/engines`. Keep it when changing those versions.
- Prisma CLI pinned to 7.10.1 (`npm i -D prisma@latest` pulled an 8.0 RC once). Keep CLI
  and `@prisma/client` on the same version.
- Prisma 7 does not read `.env` itself: `prisma.config.ts` loads `.env.local`/`.env`.
  Migrations use `DIRECT_URL` (session pooler, port 5432); the app uses `DATABASE_URL`
  (transaction pooler, port 6543, `?pgbouncer=true`).
- Integration tests mock `@/server/db` with PGlite and stub `server-only` and the TMDB
  client (`tests/integration/setup-db.ts`). Import `./setup-db` first in new test files.
- React `cache()` does not memoize outside a request (tests call services directly).
- `vercel.json` pins `"framework": "nextjs"`; the first Vercel import misdetected the
  project as a static site.
- Images use a custom loader (`src/lib/image-loader.ts`) that maps widths to TMDB's fixed
  sizes; non-TMDB URLs pass through. Don't switch back to Vercel image optimisation
  (free-plan quota).
- Vercel rejects `NEXT_PUBLIC_*` environment variables marked "Sensitive": create them
  as "Config" (secrets such as the service-role key should stay Sensitive).
- `.claude/launch.json` is a dev-server config for Claude's preview pane; harmless.

## Collaboration

- Explain outcomes briefly in plain language. Name exact files and dashboard paths.
  Put local settings in `.env.local` and keep `.env.example` free of credentials.
- The brief (`docs/PROJECT.md` Part 1) says: build straight through without pausing
  between steps, but **ask before real design/product decisions** (visual identity, key
  UX flows, privacy behaviour), batched, with 2–4 options and a recommendation.
  Design approval for UI v2 applies only to that redesign.
- Ask before anything outward-facing or hard to undo: pushing to `main` deploys to
  production; destructive database operations; changes to external accounts.
