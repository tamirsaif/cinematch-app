# CineMatch architecture

This document records the architecture as built, and every decision that changed or
extended the brief in `docs/PROJECT.md`. Algorithms are documented separately in
`docs/ALGORITHMS.md`. The newest decisions are added to the log at the bottom.

## 1. Stack

| Layer      | Choice                                            | Notes                                                                           |
| ---------- | ------------------------------------------------- | ------------------------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router), React 19, TypeScript     | Server Components by default; mutations are server actions                      |
| Styling    | Tailwind CSS v4 + tokens in `src/app/globals.css` | No component library                                                            |
| Database   | PostgreSQL on Supabase                            |                                                                                 |
| ORM        | Prisma 7 with the `pg` driver adapter             | Prisma 7 needs a driver adapter; `@prisma/adapter-pg` is the official one       |
| Auth       | Supabase Auth via `@supabase/ssr`                 | Email + password, Google OAuth                                                  |
| Storage    | Supabase Storage, public `avatars` bucket         | Uploads go through our server only                                              |
| Validation | zod 4                                             | Every server action and route handler parses its input                          |
| Tests      | Vitest                                            | Pure unit tests, plus integration tests against an in-process Postgres (PGlite) |
| Hosting    | Vercel (app) + Supabase (data)                    |                                                                                 |

### Deliberate deviations from framework defaults

- **Cache Components is off.** `create-next-app` enables `cacheComponents`. Almost every
  CineMatch page depends on the viewer (privacy, follow state, their own ratings), so the
  pages are dynamic anyway. Cache Components would add `"use cache"`/Suspense rules
  everywhere for little gain. TMDB data is cached in our database instead (section 6).
- **`proxy.ts`, not `middleware.ts`.** Next 16 renamed middleware to proxy. Ours only
  refreshes the Supabase session cookie; it makes no authorization decisions.

## 2. Folder layout

```
docs/            PROJECT.md (brief), ARCHITECTURE.md, ALGORITHMS.md
prisma/          schema.prisma, migrations/, seed.ts
src/
  app/           routes. Pages are thin: they call services and render components.
  components/    reusable UI. Never imports from server/ or the database.
  server/
    db.ts        the Prisma client singleton
    auth/        session helpers: getSessionUser, getViewer, requireViewer
    access/      THE privacy and authorization policy (single source of truth)
    services/    business logic: movies, entries, reviews, profiles, follows, taste, ...
    tmdb/        TMDB HTTP client, response mapping, cache-through loaders
  algorithms/    PURE functions: taste profile, recommendations, compatibility
  lib/           zod schemas, formatting, constants. Safe for client and server.
tests/
  unit/          algorithms, access policy, helpers
  integration/   services against a real Postgres (PGlite)
notebooks/       offline evaluation of the recommender (Python)
```

### Dependency rules

```
app (pages, actions) ──► server/services ──► server/access ──► (pure decision functions)
                                   │
                                   ├──► server/db (Prisma)
                                   ├──► server/tmdb
                                   └──► algorithms (pure)
components ──► lib only
algorithms ──► nothing from server/, no I/O
```

- Pages and server actions never query Prisma directly; they call a service.
- A service that returns another user's data must ask `server/access` first.
- `algorithms/` takes plain data in and returns plain data out.
- Files under `server/` import `"server-only"`, so a mistaken import from a client
  component fails the build instead of leaking secrets.

## 3. How Supabase is used

Supabase provides **Postgres, Auth and Storage**. The browser never queries tables.

1. The browser talks only to our Next.js server (pages, server actions, route handlers).
2. Our server talks to Postgres through Prisma, using the database connection string.
3. Supabase Auth issues the session; `@supabase/ssr` stores it in cookies. Server code
   reads it with `supabase.auth.getUser()`, which verifies the token with Supabase.
4. Avatar uploads are validated by a server action, then written to Storage with the
   service-role key. The bucket is public-read so `next/image` can load avatars.

**Row Level Security as defense in depth.** Every table in `public` has RLS enabled and
no policies at all. With RLS on and no policy, the `anon` and `authenticated` roles
(the ones the public anon key uses through Supabase's REST API) can read and write
nothing. Prisma connects as the `postgres` role, which owns the tables and bypasses RLS.
So even a leaked anon key exposes no data. The migration `rls_deny_all` does this, and
also revokes table privileges from `anon`/`authenticated` for good measure.

**Two connection strings.**

- `DATABASE_URL` is the _pooled_ connection (Supavisor transaction mode, port 6543).
  Vercel runs many short-lived serverless functions; each would otherwise open its own
  Postgres connection and quickly exhaust the database's connection limit. The pooler
  multiplexes them.
- `DIRECT_URL` is a _session_ connection (port 5432). `prisma migrate` needs session
  features (advisory locks, multi-statement transactions) that transaction pooling lacks.
  It is used only by the Prisma CLI (`prisma.config.ts`).

**Free-tier pausing.** Supabase pauses free projects after about a week without
activity. For a portfolio demo: (a) un-pause from the dashboard before sharing a link,
or (b) keep it awake with a tiny scheduled request. `GET /api/health` runs a trivial
query, and `vercel.json` schedules a daily Vercel Cron call to it, which counts as
activity. If the database is paused anyway, pages show a friendly error, not a crash.

## 4. Auth flow

- Sign up with email + password → Supabase sends a verification email → the link opens
  `/auth/confirm`, which verifies the token and starts the session.
- Google → Supabase OAuth → `/auth/callback` exchanges the code for a session.
- Password reset: `/forgot-password` sends a recovery email → `/auth/confirm?type=recovery`
  → `/reset-password` sets the new password.
- **Profile creation.** After the first sign-in the user has an auth account but no
  `profiles` row. `getViewer()` returns `{ needsOnboarding: true }` and gated pages
  redirect to `/onboarding`, where the user picks a username. We do this in app code
  (not a database trigger on `auth.users`) so all writes stay in our server code and the
  schema works on a plain Postgres in tests.
- `profiles.id` equals the Supabase `auth.users.id` (uuid). Deleting an account deletes
  the profile, which cascades to all of the user's data.

## 5. Privacy and authorization

All rules live in `src/server/access/`. See the comments in `policy.ts` for details.

### Who can see what

| Viewer                                          | Public profile                     | Private profile                    |
| ----------------------------------------------- | ---------------------------------- | ---------------------------------- |
| Owner                                           | everything                         | everything                         |
| Accepted follower                               | everything (watchlist per setting) | everything (watchlist per setting) |
| Pending requester, stranger, signed-out visitor | everything (watchlist per setting) | **minimal card only**              |

**Minimal card** (chosen by the product owner): username, display name, avatar, follower
and following counts, a lock notice, and a follow/request button. No bio, favourites,
taste profile, activity, reviews, ratings, watchlist, statistics or compatibility.

**Watchlist visibility** is a separate setting: `PUBLIC` (anyone who can see the
profile), `FOLLOWERS` (accepted followers only), `PRIVATE` (owner only). It narrows
access further and never widens it: a private account's watchlist is never public.

### Leak checklist (each is enforced in a service, not the UI)

| Surface                       | Rule                                                                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| User search                   | Returns only minimal-card fields for everybody, so private accounts can appear without leaking anything.                                       |
| Reviews on a movie page       | Query filter `visibleAuthorFilter(viewer)`: author is public, is the viewer, or the viewer is an accepted follower.                            |
| Movie average rating          | Aggregate over **all** users (an average reveals no individual), shown only once 3+ people have rated it, so no single rating can be read off. |
| Follower / following lists    | Visible only if the list owner's profile is fully visible. Entries show minimal-card fields only.                                              |
| Activity feed                 | Built only from people the viewer follows with status `ACCEPTED`.                                                                              |
| Recommendations               | Computed from the viewer's own data only. (Future collaborative filtering would use aggregates.)                                               |
| Compatibility                 | Computed only if the viewer can fully view the target. Otherwise no data is loaded at all.                                                     |
| API / server action responses | Services return DTOs built from the policy, never raw Prisma rows.                                                                             |

### Follow lifecycle

- Follow a public account → row created as `ACCEPTED`.
- Follow a private account → row created as `PENDING`; the owner can accept or decline.
- **Decline deletes the row.** The requester is then a stranger again and may request
  again later. (A blocking feature is out of scope; it is noted as future work.)
- Unfollow or cancel a request → delete the row.
- **Switching private → public: all pending requests are accepted automatically.** The
  requesters asked to follow; a public account accepts follows without approval, so
  keeping them pending would be inconsistent.
- Switching public → private: existing followers stay accepted.
- An owner can remove a follower (deletes the row).

## 6. TMDB integration

- v3 API with the Read Access Token as a Bearer header, server-side only.
- **Terms (checked 2026-11-24):** data may be cached for at most 6 months; attribution
  requires the TMDB logo (less prominent than ours) and the notice in the footer and on
  `/about`; rate limits are roughly 40 requests/second, and we must respect HTTP 429.
  Images are always loaded from TMDB's CDN; we store only paths.
- **TMDB terms forbid using TMDB content to train or validate ML/AI systems without a
  written agreement.** The recommender itself is hand-written scoring, not a trained
  model, but to stay well clear of this the offline evaluation (Phase 10) runs on the
  MovieLens dataset, not on TMDB data.

### Cache design

- `movies` and related tables are a cache of TMDB details. A movie is fetched with
  `append_to_response=credits,keywords` in one request and stored with `cached_at`.
- **Staleness:** entries older than 14 days are refreshed on the next read. The cached
  copy is served immediately and refreshed in the background (`after()`), so pages stay
  fast. A nightly cleanup is not needed while every read refreshes stale rows; rows are
  never served older than 6 months because any read refreshes them, and the
  `/api/health` cron also deletes movie rows untouched for 5 months that nobody has
  logged, rated or listed.
- **List endpoints** (search, trending, discover, similar) are not stored in the
  database. They use Next's fetch cache (`next: { revalidate }`): 1 hour for trending
  and discover, 10 minutes for search, 1 day for similar/recommended lists.
- **Credits stored: directors + top 15 billed cast.** Enough for taste and compatibility
  (lead actors carry the signal) and keeps the table small. The movie page shows these.
- **Keywords stored: up to 20 per movie.** TMDB keywords ("time travel", "dystopia",
  "psychological thriller") let the taste profile describe themes, not just genres.
- **Rate limiting:** a small in-process limiter caps concurrency at 8 requests and
  retries once on 429 using `Retry-After`.

## 7. Database schema

See `prisma/schema.prisma` for the authoritative version (it is commented).

Changes from the draft in the brief:

- **Enums** for follow status, credit role, favourite-person kind and watchlist visibility.
- **`username_lower`** is not needed: we store usernames already lower-cased and validate
  them as `[a-z0-9_]{3,20}`. Display names hold any casing. A unique index on `username`
  is therefore case-insensitive by construction.
- **`keywords` + `movie_keywords`** tables (see section 6).
- **`watch_entries.rating`** is `SmallInt` with a check constraint `1..10`.
- **`reviews`** reference the watch entry by `(user_id, movie_id)` with a composite
  foreign key, so a review can't exist without a watch entry; deleting the entry deletes
  the review. Rating without a review is simply an entry with no review row.
- **`favorite_movies`** has primary key `(user_id, position)` plus unique
  `(user_id, movie_id)`; up to 4 favourites. **`favorite_people`** likewise per kind,
  up to 4 directors and 4 actors.
- **`recommendation_snapshots`** caches computed recommendations per user (JSON) with the
  ratings fingerprint they were computed from, so they are recomputed only when the
  user's ratings change or after 24 hours.

### Indexes and why

| Index                                                  | Serves                                              |
| ------------------------------------------------------ | --------------------------------------------------- |
| `profiles(username)` unique                            | profile URLs, uniqueness                            |
| `profiles(username text_pattern_ops)`                  | prefix search `ILIKE 'abc%'` for user search        |
| `watch_entries(user_id, watched_at desc)`              | a user's diary / watched list, activity             |
| `watch_entries(movie_id)`                              | average rating per movie                            |
| `reviews(movie_id, created_at desc)`                   | reviews on a movie page, newest first               |
| `reviews(user_id, created_at desc)`                    | a user's reviews                                    |
| `watchlist_items(user_id, added_at desc)`              | a user's watchlist                                  |
| `follows` PK `(follower_id, following_id)`             | "who do I follow", follow-state lookups             |
| `follows(following_id, status)`                        | "who follows me", pending requests, follower counts |
| `movie_credits(person_id)`                             | filmography lookups for favourite people            |
| `movie_genres(genre_id)`, `movie_keywords(keyword_id)` | discovery by genre/theme from our cache             |

### Pagination

- Our own lists (reviews, diary, watchlist, followers, activity) use **cursor
  pagination** on `(created_at, id)`: stable when new rows arrive, and fast with the
  indexes above. Page size 24 for grids, 20 for reviews.
- TMDB-backed lists (search, discover) use TMDB's page numbers.

## 8. Error handling and validation

- Server actions return `{ ok: true, data } | { ok: false, error, fieldErrors? }`
  (`src/lib/action-result.ts`); they never throw to the client for expected failures.
- Inputs are parsed with zod schemas in `src/lib/validation.ts`.
- `error.tsx` boundaries show a designed error state; `not-found.tsx` for unknown
  movies and users.

## 9. Environment variables

See `.env.example`. Only `NEXT_PUBLIC_*` values reach the browser. The TMDB token and the
service-role key are read only in files that import `server-only`.

## 10. Decisions log

- **2026-11-24** Project scaffolded with create-next-app (Next 16.4). Cache Components
  disabled (section 1).
- **2026-11-24** Visual identity chosen by the product owner: "Projector amber" palette,
  Fraunces + Inter, minimal private-profile card, compatibility shown as a percentage
  with a confidence band and a "not enough data" state.
- **2026-11-24** Attribution notice uses the wording from TMDB's terms (section 3), which
  is slightly longer than the wording in the brief.
- **2026-11-24** Offline evaluation will use MovieLens because of TMDB's ML clause.
- **2026-11-24** Integration tests use PGlite through `pglite-prisma-adapter` (test-only
  dependency). A socket-based setup with the production `pg` adapter was tried first but
  dropped connections after constraint errors.
- **2026-11-24** Rate limiting: 60 server-action mutations per user per minute, in
  memory per server instance (`src/lib/rate-limit.ts`). Auth endpoints rely on
  Supabase's built-in limits.
- **2026-11-24** Security headers set in `next.config.ts` (frame-ancestors none,
  nosniff, referrer policy, permissions policy). A strict script CSP is not used because
  Next.js needs inline scripts.
- **2026-11-24** Demo seed users are profiles without auth accounts, with generated
  (seeded, reproducible) ratings from persona preferences. `storeMovieWith` lives in
  `src/server/tmdb/store.ts` (no `server-only`) so the seed can reuse it.
- **2026-11-24** Migrations are applied manually (`npm run db:deploy`), not during the
  Vercel build, so a bad migration never ships as a side effect of a push.
- **2026-11-24** Not built (future work): blocking users, account deletion UI,
  notifications, collaborative filtering.

- **2026-11-25** UI v2 (see `docs/DESIGN.md`): instant search palette backed by
  `GET /api/search` (rate limited per IP; people results use minimal-card fields only),
  live search page, poster-wall landing page with previews computed from public demo
  profiles (`src/server/services/showcase.ts`, cached 1 hour), edge-to-edge heroes,
  profile banners from the #1 favourite film (full access only; tested).
- **2026-11-25** Images use a custom `next/image` loader (`src/lib/image-loader.ts`) that
  requests the right fixed size straight from TMDB's CDN instead of Vercel's optimiser:
  faster first views and no Vercel image-optimisation quota on the free plan.
