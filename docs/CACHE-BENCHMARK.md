# Cache benchmark

Run on Node.js 24 after `npm ci`. The benchmark is part of the cache integration suite
and is opt-in.

```bash
CINEMATCH_BENCHMARK=1 npm test -- tests/integration/cache.test.ts --hookTimeout=60000 --silent=false
```

The harness uses the real recommendation service, TMDB client, cache and Prisma queries
against a migrated, in-process PGlite database. It stubs `fetch` at the HTTP boundary with
a synthetic JSON response and 40 ms of delay per call. No live TMDB or Supabase requests
are made. There is no Next.js list-response cache in this runner, so every list fetch
that reaches the stub counts as one request.

Each run discards one warm-up iteration and records 20 samples per path. Cold detail
samples use a new movie ID. Warm samples repeat the same read. The concurrent cold sample
starts three detail reads and one batch-cache read for a new ID together. Each cold
recommendation sample uses a fresh viewer with three ratings, two list requests and six
uncached candidates. The warm sample reads the newly stored snapshot for that viewer.
Timings include database work and count upstream calls through completion. p50 is the
median, and p95 uses the nearest rank.

## Results

Measured on the same x86-64 cloud instance (Intel Xeon Platinum 8573C, Node.js 24.22.3).
The baseline used the original cache code at [`fc2b2b3`](https://github.com/tamirsaif/cinematch-app/commit/fc2b2b3) with the same benchmark harness.

| Path | Before p50 / p95 (ms) | After p50 / p95 (ms) | Before / after upstream calls across 20 samples |
| --- | ---: | ---: | ---: |
| Movie detail, cold | 61.52 / 73.41 | 65.77 / 74.92 | 20 / 20 |
| Movie detail, warm | 7.78 / 12.39 | 7.68 / 12.77 | 0 / 0 |
| Same movie, four overlapping cold calls | 101.74 / 113.74 | 63.03 / 76.39 | 80 / 20 |
| Recommendations, cold | 167.77 / 290.33 | 181.19 / 262.68 | 160 / 160 |
| Recommendations, warm snapshot | 6.48 / 10.58 | 8.24 / 11.34 | 0 / 0 |

The existing database cache and recommendation snapshots eliminated upstream calls
on the warm paths. Sharing one in-flight fetch and write cut calls by 75% and median
latency by 38% on the overlapping cold path. The sharing is per server instance.
Recommendation generation now checks which movies are cached once while applying its
existing 60-miss budget. The cold recommendation sample's median rose while its p95
fell, so these runs do not establish a recommendation latency improvement.

These numbers describe a controlled service-level benchmark. Actual latencies depend
on deployment region, Supabase and TMDB round trips, process cold starts, candidate
counts and Next.js list caching.
