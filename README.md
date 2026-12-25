# CineMatch

CineMatch is a social film diary. Log and rate films, see a taste profile based on your
ratings, and discover films with explanations tied to what you enjoyed. Compare your
taste with other viewers when there is enough evidence to give a useful estimate.

[Live demo](https://cinematch-ivory-six.vercel.app)

![CineMatch About page showing the signed-out interface and taste profile explanation](docs/screenshots/about.webp)

## Engineering highlights

- **Explainable recommendations.** The TypeScript scorer uses five feature dimensions,
  a Bayesian quality prior, and a per-director diversity cap. It ties recommendations
  to positively rated films and the features they share.
- **Privacy in database queries.** One server-side access policy controls what viewers
  can see. PostgreSQL row-level security denies direct table access to browser roles.
  Integration tests exercise visibility, following, diary behavior and schema
  constraints against PGlite.
- **Cache-aware reads.** A 24-hour recommendation snapshot is invalidated by diary and
  watchlist changes. TMDB detail reads use a PostgreSQL cache with background refresh.
  Overlapping misses for the same film share one upstream request and cache write per
  server instance.
- **Secret-free CI.** GitHub Actions installs locked dependencies and runs ESLint,
  TypeScript, Vitest and the Python evaluation tests without a hosted test database.

## Architecture

Next.js App Router renders the application. Server components and server actions
call business logic in `src/server/services/`. Server-side Prisma connects to
PostgreSQL on Supabase. Supabase Auth handles sessions, and Supabase Storage holds
avatars. TMDB supplies film metadata, while `src/algorithms/` contains pure functions
for taste profiles, recommendations and compatibility.

See [architecture and access rules](docs/ARCHITECTURE.md) and
[scoring formulas](docs/ALGORITHMS.md).

## Offline evaluation

The September 2018 MovieLens latest-small release contains 100,836 ratings. The
chronological evaluation scored 27 users with sufficient training history and a
relevant held-out film in the training catalogue.

| Method | Precision@10 | Recall@10 | NDCG@10 | Catalogue coverage |
| --- | ---: | ---: | ---: | ---: |
| CineMatch | 0.01481 | 0.00168 | 0.01753 | 3.06% |
| Popularity | 0.05185 | 0.03540 | 0.06096 | 0.85% |
| Random | 0.00370 | 0.00066 | 0.00236 | 3.42% |

Popularity led the ranking metrics. CineMatch achieved wider catalogue coverage than
popularity. This evaluation uses only genres, decades and a training-derived rating
prior, so it does not measure the full production pipeline. The dataset, split,
metrics and reproduction commands are in the [evaluation notes](notebooks/README.md).

## Cache benchmark

In a 20-sample benchmark against local PostgreSQL with a 40 ms stubbed upstream
delay, four concurrent cold requests for one movie went from **four upstream calls
to one**, and median latency fell from **101.74 ms to 63.03 ms**. A fresh recommendation
snapshot served repeat reads with zero upstream calls. Full timings, request counts
and the test command are in the [benchmark notes](docs/CACHE-BENCHMARK.md).

## Run locally

Use Node.js 24 to match CI. Run commands from the repository root. For the full app,
fill in `.env.local` with credentials for a development Supabase project and TMDB.
Email/password works without Google Cloud. Google sign-in is optional.
Use the transaction pooler (6543) for `DATABASE_URL` and the session pooler (5432)
for `DIRECT_URL`.

```bash
npm ci
cp -n .env.example .env.local
# Confirm both database URLs target the same development project.
npm run db:deploy
npm run dev
```

See the [setup and deployment guide](docs/SETUP.md) for database, authentication, optional
demo data, and environment variable details.

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate Next.js route types and check TypeScript |
| `npm test -- --maxWorkers=2 --hookTimeout=60000` | Vitest unit and PGlite integration tests |
| `python3 -B -m unittest discover -s notebooks` | Evaluation protocol and metric regression tests |
| `npm run build` | Production build with Prisma generation and Google Fonts downloads |

The automated checks require no app credentials. Production deployment uses Vercel
and keeps database migrations separate from the build.

---

This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
approved by TMDB. Non-commercial portfolio project.
