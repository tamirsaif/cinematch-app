# CineMatch

A social film diary built around taste. Log and rate what you watch, and CineMatch
draws a portrait of your taste, recommends what to watch next with reasons, and tells
you how compatible your taste is with other people's, honestly, with a confidence band.

**Stack:** Next.js 16 (App Router, server actions) · TypeScript · Tailwind CSS v4 ·
PostgreSQL on Supabase · Prisma 7 · Supabase Auth (email + Google) · TMDB API ·
Vitest · Vercel.

## Highlights

- **Explainable algorithms, written from scratch** (`src/algorithms/`, pure functions,
  documented in [`docs/ALGORITHMS.md`](docs/ALGORITHMS.md)):
  - taste profiles that judge ratings relative to each person's own average, with
    Bayesian-style shrinkage so one film can't define you;
  - content-based recommendations with "because you rated X and Y highly" reasons and
    a diversity cap;
  - four-component taste compatibility whose score is shrunk toward 50% and shown with a
    confidence range, or not at all when there isn't enough data.
- **Privacy enforced on the server** in one module (`src/server/access/`): private
  accounts show only a minimal card; reviews, feeds, follower lists and compatibility
  are filtered in queries, and Row Level Security denies all direct table access as
  defense in depth. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) §5.
- **Tests:** 80+ unit and integration tests, including the access policy for six viewer
  types and integration tests against a real Postgres engine (PGlite) with no Docker.
- **Offline evaluation** of the recommender against popularity and random baselines
  ([`notebooks/`](notebooks/README.md)).
- A distinct "projector amber" design system: Fraunces + Inter, posters and backdrops
  carrying the colour, reduced-motion support.

## Run it

```bash
cp .env.example .env.local   # fill in Supabase + TMDB values (see docs/SETUP.md)
npm install
npm run db:deploy            # apply migrations
npm run db:seed              # optional demo films and users
npm run dev
```

| Command                                                 | What it does                                  |
| ------------------------------------------------------- | --------------------------------------------- |
| `npm test`                                              | unit + integration tests (no accounts needed) |
| `npm run typecheck` / `npm run lint`                    | static checks                                 |
| `npm run build`                                         | production build                              |
| `python3 notebooks/evaluate_recommender.py --synthetic` | recommender evaluation                        |

Full account setup (Supabase, TMDB, Google, Vercel): [`docs/SETUP.md`](docs/SETUP.md).

## Project layout

```
src/app/          routes: pages, server actions, route handlers
src/components/   reusable UI (MovieCard, Poster, RatingStars, Avatar, charts…)
src/server/       auth, access policy, services, TMDB client and cache
src/algorithms/   taste, recommendations, compatibility (pure, tested)
prisma/           schema, migrations (incl. RLS), demo seed
tests/            unit + integration tests
notebooks/        offline evaluation
docs/             brief, architecture, algorithms, setup
```

---

<sub>This website uses TMDB and the TMDB APIs but is not endorsed, certified, or
otherwise approved by TMDB. Non-commercial portfolio project.</sub>
