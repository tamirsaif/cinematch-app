# CineMatch

**[Try the live demo](https://cinematch-ivory-six.vercel.app) · [View CI runs](https://github.com/tamirsaif/cinematch-app/actions/workflows/ci.yml) · [Explore the architecture](docs/ARCHITECTURE.md)**

CineMatch is a social film diary that explains what to watch next. Rate a film,
see which themes and filmmakers stand out in your history, and compare your taste
with friends.

![Dune: Part Two with its synopsis, themes and a four-and-a-half-star diary rating](docs/screenshots/details.webp)

**Next.js · TypeScript · PostgreSQL · Prisma · Supabase · Tailwind CSS**

## From a rating to a recommendation

The dashboard leads with one film and the reasons behind it. Here, a high rating
for *Captain America: Civil War* helps put *Avengers: Endgame* at the top of the list.

![Signed-in dashboard featuring Avengers: Endgame and three reasons for the pick](docs/screenshots/dashboard.webp)

Expand a recommendation to see the connections. For *Dune*, the trail leads back
to *Dune: Part Two*, director Denis Villeneuve and two recurring themes.

![Six recommendations with the explanation for Dune expanded](docs/screenshots/recommendations.webp)

### A taste profile built from the diary

Across 42 logged films and 38 ratings, this viewer rates adventure and science fiction
above their own average. The genre chart separates what they enjoy from what they
watch most often. Comparisons between viewers also show confidence and withhold a
score when there is too little evidence.

![Taste profile with genre preferences, rating distribution, decades and recurring themes](docs/screenshots/portrait.webp)

| Discover films | Revisit the diary |
| --- | --- |
| [![Discover page featuring the top trending film](docs/screenshots/discover.webp)](docs/screenshots/discover.webp) | [![Watched films with poster art, release years and star ratings](docs/screenshots/diary.webp)](docs/screenshots/diary.webp) |
| Browse trending films or narrow the catalogue with filters. | Switch between all watched films and rated entries. |

*Captured from the running app with a fictional local profile, generated diary entries and TMDB film data.*

## Engineering decisions

- **Explainable ranking.** The TypeScript scorer weighs genres, keywords, directors,
  cast and release decade. A Bayesian prior accounts for film quality, and a cap on
  films per director keeps one filmmaker from dominating the list.
- **Server-side privacy.** A shared access policy checks visibility before loading
  another viewer’s diary for comparison. PostgreSQL row-level security denies direct
  table access to browser roles. PGlite integration tests cover access rules, follows,
  diary actions and schema constraints.
- **Cache invalidation.** Recommendation snapshots last up to 24 hours. Diary and
  watchlist changes invalidate them earlier. The TMDB detail cache refreshes stale
  entries in the background and shares overlapping requests within a server instance.
- **Credential-free CI.** GitHub Actions installs locked dependencies and runs lint,
  type checks, Vitest and Python tests without a hosted database or app credentials.

### Architecture

Next.js App Router pages and server actions call the [service layer](src/server/services).
Prisma handles PostgreSQL queries. Supabase provides authentication and avatar storage.
TMDB supplies film metadata. The [ranking and compatibility algorithms](src/algorithms)
operate on plain data, so tests can exercise them without network or database access.

[Architecture and privacy policy](docs/ARCHITECTURE.md) · [Scoring formulas](docs/ALGORITHMS.md) · [Integration tests](tests/integration)

## Performance and evaluation

### Cache benchmark

Four overlapping cold reads of the same film went from **four upstream calls to one**
per sample. Median latency fell **38%**, from **101.74 ms to 63.03 ms**.
A warm recommendation snapshot served repeat reads with zero upstream calls.

The benchmark used 20 samples per path after warm-up, an in-process PostgreSQL
database (PGlite) and a simulated 40 ms upstream delay. The improvement applies
to overlapping film requests. Cold recommendation generation had a higher median
and a lower p95. [Methodology, timings and reproduction command](docs/CACHE-BENCHMARK.md)

### Offline recommendation evaluation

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

## Run locally

Use Node.js 24 to match CI. From the repository root, follow the
[setup guide](docs/SETUP.md) to configure a development Supabase project and TMDB.
Email/password works without Google Cloud. Google sign-in is optional.
Use the transaction pooler (6543) for `DATABASE_URL` and the session pooler (5432)
for `DIRECT_URL`.

```bash
npm ci
cp -n .env.example .env.local
# Fill in .env.local and confirm both URLs point to the same development database.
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

The CI checks require no app credentials. Production deployment uses Vercel
and keeps database migrations separate from the build.

---

This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
approved by TMDB. Non-commercial portfolio project.
