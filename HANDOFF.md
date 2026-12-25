# CineMatch handoff

State as of **2026-12-06**, at commit [`8ba3249`](https://github.com/tamirsaif/cinematch-app/commit/8ba3249) on `main` (in sync with
`origin/main`, working tree clean). Written for the next coding agent. Read `AGENTS.md`
first for the rules; this file is the "what exists and why" picture.

Legend used below: **Verified** = checked against the running app or the real database,
not just tests. **Tested** = covered by automated tests (86 passing) but not exercised on
the live site. **Unverified** = implemented, not checked either way.

---

## 1. Original vision and intended functionality

From the brief (`docs/PROJECT.md`, which contains both the working rules in Part 1 and
the original product spec in Part 2):

- Social movie discovery: like Letterboxd's tracking and social features, with the
  emphasis on **personalised recommendations** and **taste compatibility** between users.
- Core features: film search and discovery with filters; film pages (poster, backdrop,
  synopsis, genres, runtime, director, cast, average user rating, reviews, similar
  films); ratings and reviews (rate without reviewing; edit/delete reviews); watchlist
  and watched history; rich profiles with a **taste profile** and meaningful
  visualisations; explainable recommendations from the user's own ratings (no external
  AI API); compatibility scores that account for data volume; following; public/private
  accounts with follow requests, **enforced on the backend**.
- Premium cinematic dark design, distinctive, not a Letterboxd clone or a generic dashboard.
- Portfolio angle: equal weight on software engineering quality and the ML/AI-style
  algorithms (documented, tested, evaluated offline).
- Fixed tech decisions: Next.js App Router + TypeScript, Supabase (Postgres, Auth,
  Storage), Prisma, Tailwind, TMDB, pure-TypeScript algorithms tested with Vitest, Python
  notebook evaluation, Vercel hosting from the start.

## 2. Fully implemented

| Area                                  | What exists                                                                                                                                                                                                      | Status                                                                                                                                                          |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundation                            | Next 16, Tailwind v4 tokens, lint/format, Vitest, `.env.example`                                                                                                                                                 | Verified (build, CI-less local checks)                                                                                                                          |
| Database                              | 16 tables, 2 migrations applied to Supabase, RLS on every table                                                                                                                                                  | Verified: migrations applied; RLS on all 16 tables; anon key gets "permission denied" via Supabase REST                                                         |
| Email sign-up / sign-in / onboarding  | Supabase Auth, confirmation email, username onboarding                                                                                                                                                           | Verified on live (signup, confirmation and login)                                                                                                               |
| Password reset                        | `/forgot-password` → email → `/auth/callback` or `/auth/confirm` → `/reset-password`                                                                                                                             | Unverified on live                                                                                                                                              |
| TMDB integration                      | search, discover (sort/decade/genre via URL), trending, film details cached in DB, keywords, credits                                                                                                             | Verified on live                                                                                                                                                |
| Film page                             | full-bleed hero, ratings (CineMatch + TMDB), synopsis, themes, cast row, reviews (privacy-filtered, cursor-paginated), "More like it"                                                                            | Verified on live (signed out)                                                                                                                                   |
| Ratings                               | half-star input (1..10 stored), watched toggle, optimistic UI                                                                                                                                                    | Verified on live                                                                                                                                                |
| Reviews create/edit/delete, watchlist | server actions + rules (rating implies watched; watched removes from watchlist; un-watching deletes review)                                                                                                      | Tested; not yet used on live                                                                                                                                    |
| Profiles                              | overview (favourites, taste portrait, recent), films, reviews, watchlist, followers/following tabs, favourite-film banner                                                                                        | Verified on live for demo profiles (signed out)                                                                                                                 |
| Settings                              | display name, bio, privacy, watchlist visibility, avatar upload/remove, ordered favourites (films, directors, actors) via TMDB picker                                                                            | Tested; avatar upload and favourites unverified on live (Storage bucket `avatars` does not exist yet; it is created on first upload by the service-role client) |
| Follows & privacy                     | follow/unfollow, requests, accept/decline (decline deletes), remove follower, going public auto-accepts pending, minimal card for private profiles                                                               | Tested (six viewer types + lifecycle); private-profile hiding verified on live for a signed-out viewer                                                          |
| User search                           | prefix/contains search; private users appear with minimal fields only                                                                                                                                            | Tested; verified via live `/api/search`                                                                                                                         |
| Taste profile                         | algorithm + portrait (headline, traits, genre spectrum, eras, rating curve, themes, top people, stats)                                                                                                           | Verified on live (demo users)                                                                                                                                   |
| Recommendations                       | content-based scorer with reasons and director-diversity cap, snapshot cache per user                                                                                                                            | Verified: a snapshot was computed on live. The redesigned signed-in `/home` UI ("Tonight's pick") has **not** been visually checked                             |
| Compatibility                         | 4 components, confidence shrinkage, "not enough data" state, breakdown page                                                                                                                                      | Verified on live (low-confidence result)                                                                                                                        |
| Activity feed                         | recent entries of ACCEPTED follows on `/home`                                                                                                                                                                    | Tested; live feed with activity unverified                                                                                                                      |
| Hardening                             | error/not-found/loading states, 60 actions/min/user, 90 searches/min/IP, security headers, health route + daily cron                                                                                             | Partially verified (headers and `/api/health` on live; cron execution not checked)                                                                              |
| UI v2 redesign                        | instant search palette (⌘K, `/`), live search page, poster-wall landing with live previews, edge-to-edge heroes, responsive header, faster TMDB image loader, cinematic auth pages, footer, About "How it works" | Verified on live (signed-out pages, desktop and 375px mobile)                                                                                                   |
| Demo data                             | ~130 TMDB films, 12 demo personas (2 private), follows, reviews                                                                                                                                                  | Verified (seeded on Supabase; 2 films skipped due to TMDB 5xx)                                                                                                  |
| Docs                                  | ARCHITECTURE, ALGORITHMS, DESIGN, SETUP, README, notebooks/README                                                                                                                                                | Done                                                                                                                                                            |

## 3. Partially implemented

- **Google sign-in**: code is complete (`signInWithGoogle`, `/auth/callback`) but hidden
  behind `NEXT_PUBLIC_GOOGLE_SIGN_IN="true"`, which is not set. Needs Google Cloud OAuth
  client + Supabase provider config (docs/SETUP.md §3). Setup is optional.
- **Offline evaluation (Phase 10)**: `notebooks/evaluate_recommender.py` runs and was
  checked on synthetic data only. MovieLens results have not been produced (the dataset
  was not downloaded; obtain approval before downloading).
- **README screenshots (Phase 10)**: not added.
- **Email delivery at scale**: works with Supabase's built-in sender, which is rate
  limited to a few emails/hour (testing only). Custom SMTP (e.g. Resend) not configured.
- **Supabase email templates**: docs recommend `token_hash` templates so links work across
  devices. Template configuration is **unverified**. The default PKCE flow works only
  in the same browser that signed up.
- **TMDB cache pruning**: implemented in `/api/health` when called with
  `Authorization: Bearer $CRON_SECRET` (Vercel Cron does this). `CRON_SECRET` exists in
  `.env.local` and was very likely pasted into Vercel with the rest, but this is
  unverified, as is whether the cron has run.

## 4. Not started

- Continuous integration (GitHub Actions running lint/typecheck/tests/build).
- Blocking users; account deletion UI; changing email/username; notifications.
- Collaborative-filtering recommendations; diversity re-ranking beyond the director cap.
- Diary features beyond one entry per film (rewatches, watch dates chosen by the user).
- Lists/collections, likes or comments on reviews.
- Analytics/monitoring, error tracking.

## 5. Known bugs and issues

1. **Signed-in `/home` redesign is visually unverified** (no test account was available to
   the previous agent). Data path is verified; layout is not.
2. **"More like it" can be weak**: when TMDB `/recommendations` returns fewer than 6
   films, `getSimilar` falls back to `/similar`, which gives poor matches (e.g. Inception
   showed _Paycheck_, _Push_). Lists are cached by Next's fetch cache for a day.
3. **First recommendation run can be slow**: may fetch up to 60 uncached films from TMDB
   (8 concurrent). Worked on live once; latency and Vercel function time limits were not
   measured.
4. **Rate limiting is per serverless instance** (in-memory map), so the effective limit on
   Vercel is higher than configured. Documented trade-off.
5. **Signed-out landing page depends on demo users** `theo_vance` and `space_cadet`
   existing and being public; if not, the preview sections silently disappear.
6. **Dev server staleness**: Turbopack occasionally serves an old version of a route
   after edits. Restart `npm run dev`.
7. Seed run skipped 2 films (TMDB 5xx). Harmless; they're fetched on demand.
8. No automated end-to-end (browser) tests; UI was checked manually.

No known data-leak or privacy bugs. The privacy rules are covered by unit tests (six
viewer types) and integration tests (reviews, search, follow lists, diary, banner,
compatibility).

## 6. Important decisions and why

| Decision                                                                                                                     | Reason                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Build straight through phases 0–10, ask only for design decisions                                                            | Brief Part 1 (overrides Part 2's "one phase at a time").                                                            |
| Visual identity: "Projector amber" palette, Fraunces + Inter                                                                 | Kept in the v2 redesign.                                                                                            |
| Private profile shows the minimal card: username, display name, avatar, follower/following counts, request button            | No bio, favourites, taste, activity or compatibility.                                                               |
| Compatibility shown as % + confidence label + range, or "Not enough shared films yet"                                        | Rule: no number if either user has < 5 ratings, or < 2 shared rated films while one has < 20.                       |
| Design decisions delegated for UI v2 (2026-11-25)                                                                            | Approval applied only to that redesign.                                                                             |
| Cache Components OFF                                                                                                         | Nearly every page depends on the viewer; TMDB data is cached in our DB instead. Simpler mental model.               |
| All data access through our server; RLS deny-all                                                                             | Brief requirement; privacy logic stays in readable, tested code; a leaked anon key exposes nothing.                 |
| Profile created in app code (`/onboarding`), not a DB trigger on `auth.users`                                                | Keeps writes in our code and lets tests run on plain Postgres. `profiles.id` = auth user id, no FK to `auth.users`. |
| Decline deletes the follow row; going public accepts all pending requests                                                    | Requester becomes a stranger and can ask again; a public account doesn't approve follows.                           |
| Community average includes private users' ratings, shown only at ≥ 3 ratings                                                 | An aggregate reveals no individual once enough people contribute.                                                   |
| Ratings stored as integers 1..10                                                                                             | Half-star UI without floats; check constraint in DB.                                                                |
| Usernames stored lower-case, `[a-z0-9_]{3,20}`, reserved words blocked                                                       | Case-insensitive uniqueness without extra columns; avoids route clashes.                                            |
| Store directors + top 15 cast + up to 20 keywords per film; ignore meta keywords ("duringcreditsstinger" etc.)               | Enough signal for taste; keywords give themes; meta tags aren't content.                                            |
| TMDB details cached in DB, refreshed after 14 days (served stale, refreshed in `after()`); unused rows pruned after 150 days | TMDB terms: max 6 months caching.                                                                                   |
| Offline evaluation on MovieLens, not TMDB                                                                                    | TMDB terms forbid using its content to train/validate ML systems.                                                   |
| TMDB attribution uses TMDB's own wording (longer than the brief's)                                                           | Compliance with TMDB terms §3.                                                                                      |
| Migrations run manually (`npm run db:deploy`), not in the Vercel build                                                       | A bad migration shouldn't ship as a side effect of a push.                                                          |
| Integration tests on PGlite via `pglite-prisma-adapter`                                                                      | In-process tests avoid Docker and dropped socket connections.                                                       |
| Demo users are profiles without auth accounts (ids start `de300000-0000-4000-8000-`), reproducible generated ratings         | Algorithms need data before real users exist; nobody can log in as them.                                            |
| Custom image loader straight to TMDB CDN                                                                                     | Faster first views; avoids Vercel's free-plan image-optimisation quota.                                             |
| `vercel.json` sets `framework: nextjs`                                                                                       | First import was misdetected as a static site ("No Output Directory named public").                                 |
| Google sign-in hidden behind a flag                                                                                          | Optional provider, disabled by default.                                                                                 |

## 7. Database structure

Authoritative: `prisma/schema.prisma` (commented). Postgres on Supabase, schema `public`.

- `profiles` (id uuid = Supabase auth id, username unique, display_name, bio, avatar_url,
  is_private, watchlist_visibility PUBLIC|FOLLOWERS|PRIVATE, timestamps)
- TMDB cache: `movies` (PK tmdb_id; title, dates, runtime, overview, tagline,
  poster/backdrop paths, vote stats, popularity, cached_at), `genres`, `movie_genres`,
  `keywords`, `movie_keywords`, `people`, `movie_credits` (role DIRECTOR|CAST, cast_order)
- Diary: `watch_entries` (PK user_id+movie_id, rating 1..10 nullable, watched_at),
  `reviews` (unique user+movie; composite FK to the watch entry, cascades),
  `watchlist_items`
- `favorite_movies` (≤ 4, ordered), `favorite_people` (≤ 4 per kind DIRECTOR|ACTOR)
- `follows` (PK follower_id+following_id, status PENDING|ACCEPTED, no self-follow)
- `recommendation_snapshots` (per user JSON + diary/watchlist fingerprint)
- Hand-written migration `20261124000100_constraints_and_rls`: check constraints,
  username prefix index (`text_pattern_ops`), RLS enable on all tables, revoke from
  `anon`/`authenticated`.
- Live DB contents (2026-12-06): 1 real user, 12 demo users, 232 cached films.

## 8. External integrations

- **Supabase**: Postgres (pooled `DATABASE_URL` for the app, direct/session `DIRECT_URL`
  for migrations), Auth (email confirmation on; Site URL and redirect URLs set to the
  Vercel domain and `http://localhost:3000/**`), Storage (public `avatars`
  bucket, created lazily). Free projects pause after ~1 week idle; the daily cron call to
  `/api/health` is meant to keep it awake.
- **TMDB v3**: Bearer Read Access Token; ~40 req/s soft limit, 429 handled; images from
  `image.tmdb.org`.
- **Vercel**: project imported from GitHub `tamirsaif/cinematch`, production branch
  `main`, URL https://cinematch-ivory-six.vercel.app; daily cron `0 6 * * *` →
  `/api/health`.
- **Google OAuth**: not configured.

## 9. Environment variables (names only)

| Name                            | Where       | Notes                                                                                                                                      |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                  | server      | Supabase transaction pooler, port 6543, `?pgbouncer=true`. Password special characters must be URL-encoded.                                |
| `DIRECT_URL`                    | CLI + seed  | Supabase session pooler, port 5432                                                                                                         |
| `NEXT_PUBLIC_SUPABASE_URL`      | public      |                                                                                                                                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public      | safe because of RLS deny-all                                                                                                               |
| `SUPABASE_SERVICE_ROLE_KEY`     | server only | avatar uploads, admin ops                                                                                                                  |
| `TMDB_READ_ACCESS_TOKEN`        | server only | long `eyJ…` token, not the short API key                                                                                                   |
| `NEXT_PUBLIC_SITE_URL`          | public      | `http://localhost:3000` locally; the Vercel URL in production                                                                              |
| `CRON_SECRET`                   | server only | optional; enables cache pruning in `/api/health`                                                                                           |
| `NEXT_PUBLIC_GOOGLE_SIGN_IN`    | public      | `"true"` to show Google sign-in; currently unset (off)                                                                                     |

Keep local values in `.env.local`. Set `NEXT_PUBLIC_SITE_URL` to the production URL in Vercel.

## 10. Current development status

- All brief phases 0–10 are implemented; Phase 10 extras (screenshots, MovieLens
  numbers) and Google sign-in remain. UI v2 redesign is live.
- Quality gates at handoff: lint clean, typecheck clean, 14 test files / 86 tests
  passing, production build succeeds, live pages return 200 in < 1 s.
- Visual verification of the signed-in home page remains open.

## 11. Things that are easy to misunderstand

- `AGENTS.md`'s top block is generated by `next dev`; keep it, don't fight it.
- `docs/PROJECT.md` Part 2 says "don't implement everything at once / explain each
  step"; Part 1 (newer) overrides that: build through, ask only design questions.
- `.env.example` must contain **no real values**; real ones go in `.env.local`.
- Demo users can't sign in, and are not test fixtures: the landing page uses them.
- Visiting `/` while signed in redirects to `/home` (landing is for signed-out visitors).
- `unstable_cache` is used for the landing showcase (1 hour) even though Cache
  Components is off; that's intended.
- `recommendation_snapshots` recompute only when the diary/watchlist fingerprint changes
  or after 24 h; seeing stale recommendations right after DB edits by hand is expected.
- The compatibility percentage is shrunk toward 50% by confidence; a "low" 54% with
  82% rating agreement is correct behaviour, not a bug.
- Profile banners use the #1 favourite film's backdrop and appear only with full access
  (private profiles you can't see get no banner, by design).
- Ratings in the UI are stars (0.5–5); in the DB and algorithms they're 1–10.
- `src/server/tmdb/store.ts` intentionally lacks `server-only` (the seed imports it).
- The Python evaluation re-implements the TypeScript formulas; if you change
  `src/algorithms/*`, update `notebooks/evaluate_recommender.py` and `docs/ALGORITHMS.md`.
