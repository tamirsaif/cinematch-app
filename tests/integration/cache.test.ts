import "./setup-db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeMovie, makeUser, uid } from "./fixtures";
import { getDb } from "./setup-db";

// Override the shared test stub before loading the services. Fetch is stubbed per test.
vi.doUnmock("@/server/tmdb/client");
const { getRecommendations } = await import("@/server/services/recommendations");
const { ensureMoviesCached, getMovieDetail } = await import("@/server/tmdb/cache");

function stubTmdb(candidateIds: number[] = [], delayMs = 0) {
  const movie = (id: number) => ({
    id,
    title: `Fixture ${id}`,
    release_date: "2015-01-01",
    poster_path: null,
    backdrop_path: null,
    vote_average: 8,
    vote_count: 500,
  });
  const fetchFixture = vi.fn(async (url: URL) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const detail = url.pathname.match(/\/movie\/(\d+)$/);
    if (detail) return Response.json({ ...movie(Number(detail[1])), genres: [] });
    if (url.pathname.endsWith("/recommendations")) {
      return Response.json({ page: 1, total_pages: 1, results: candidateIds.map(movie) });
    }
    throw new Error(`Unexpected fixture endpoint ${url.pathname}`);
  });
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "test-fixture");
  vi.stubGlobal("fetch", fetchFixture);
  return fetchFixture;
}

async function seedDiary(user: number) {
  const db = getDb();
  await makeUser(db, user);
  await db.watchEntry.createMany({
    data: [10, 7, 2].map((rating, index) => ({ userId: uid(user), movieId: index + 1, rating })),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("server caches", () => {
  it("shares one cold write across overlapping callers", async () => {
    const upstream = stubTmdb([], 40);
    const [detail, cached, otherDetail] = await Promise.all([
      getMovieDetail(900),
      ensureMoviesCached([900]),
      getMovieDetail(900),
    ]);
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(detail).toMatchObject({ tmdbId: 900 });
    expect(cached).toEqual(new Set([900]));
    expect(otherDetail).toEqual(detail);
  });

  it("permits a retry after a failed fill and applies the fetch budget only to misses", async () => {
    const upstream = stubTmdb();
    upstream.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(getMovieDetail(910)).rejects.toThrow(/503/);
    await makeMovie(getDb(), 911);
    upstream.mockClear();

    expect(await ensureMoviesCached([910, 912, 911, 910], 1)).toEqual(new Set([910, 911]));
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(await getDb().movie.findUnique({ where: { tmdbId: 912 } })).toBeNull();
  });

  it("reuses the recommendation snapshot and invalidates it after a watchlist change", async () => {
    const db = getDb();
    for (const id of [1, 2, 3]) await makeMovie(db, id);
    await seedDiary(1);
    const upstream = stubTmdb([10, 11, 12, 13, 14, 15]);
    const first = await getRecommendations(uid(1));
    expect(first.items).toHaveLength(6);
    expect(upstream).toHaveBeenCalledTimes(8);

    upstream.mockClear();
    expect(await getRecommendations(uid(1))).toEqual(first);
    expect(upstream).not.toHaveBeenCalled();

    const excluded = first.items[0].movieId;
    await db.watchlistItem.create({ data: { userId: uid(1), movieId: excluded } });
    const next = await getRecommendations(uid(1));
    expect(next.items).toHaveLength(5);
    expect(next.items.some((item) => item.movieId === excluded)).toBe(false);
    expect(upstream).toHaveBeenCalledTimes(2);
  });
});

if (process.env.CINEMATCH_BENCHMARK === "1") {
  it("measures cold and warm cache paths", async () => {
    const samples = 20;
    const db = getDb();
    const candidateIds = [20, 21, 22, 23, 24, 25];
    const upstream = stubTmdb(candidateIds, 40);
    const results: Record<string, { ms: number[]; requests: number }> = {};
    async function measure<T>(name: string, work: () => Promise<T>): Promise<T> {
      upstream.mockClear();
      const start = performance.now();
      const result = await work();
      const timing = (results[name] ??= { ms: [], requests: 0 });
      timing.ms.push(performance.now() - start);
      timing.requests += upstream.mock.calls.length;
      return result;
    }
    // One discarded iteration warms up Prisma, PGlite and the fixture code.
    for (let index = 0; index <= samples; index++) {
      const id = 1000 + index;
      const shared = 2000 + index;
      await seedDiary(id);
      await db.movie.deleteMany({ where: { tmdbId: { in: candidateIds } } });
      const cold = await measure("movie cold", () => getMovieDetail(id));
      expect(cold?.tmdbId).toBe(id);
      expect(await measure("movie warm", () => getMovieDetail(id))).toEqual(cold);
      const concurrent = await measure("movie 4 concurrent cold", () =>
        Promise.all([
          getMovieDetail(shared),
          getMovieDetail(shared),
          ensureMoviesCached([shared]),
          getMovieDetail(shared),
        ]),
      );
      expect(concurrent[0]).toMatchObject({ tmdbId: shared });
      expect(concurrent[1]).toEqual(concurrent[0]);
      expect(concurrent[2]).toEqual(new Set([shared]));
      expect(concurrent[3]).toEqual(concurrent[0]);
      const recs = await measure("recommendations cold", () => getRecommendations(uid(id)));
      expect(recs.items).toHaveLength(candidateIds.length);
      expect(await measure("recommendations warm", () => getRecommendations(uid(id)))).toEqual(
        recs,
      );
      if (index === 0) for (const name of Object.keys(results)) delete results[name];
    }
    console.log(
      JSON.stringify(
        Object.entries(results).map(([path, { ms, requests }]) => {
          ms.sort((a, b) => a - b);
          return {
            path,
            samples,
            p50ms: ((ms[9] + ms[10]) / 2).toFixed(2),
            p95ms: ms[18].toFixed(2),
            requests,
          };
        }),
        null,
        2,
      ),
    );
  }, 60_000);
}
