import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { ensureMoviesCached } from "@/server/tmdb/cache";
import { discoverMovies, similarMovies } from "@/server/tmdb/lists";
import { buildTasteProfile, topAffinities } from "@/algorithms/taste";
import { recommend, type Recommendation } from "@/algorithms/recommend";
import { featureInclude, loadDiary, toMovieFeatures } from "./taste";

/**
 * Recommendations for the signed-in viewer (only ever their own: no access check
 * needed, and no other user's data is involved).
 *
 * Pipeline:
 *  1. Load the diary and build the taste profile.
 *  2. Gather CANDIDATES (films the user hasn't seen) from:
 *     - TMDB "recommendations" for the user's 6 best-liked films,
 *     - TMDB discover for their top 2 genres, sorted by rating,
 *     - our own cache: films by their top directors.
 *  3. Make sure candidates are cached with credits + keywords (one TMDB call each,
 *     at most NEW_FETCH_BUDGET new ones per run, the rest next time).
 *  4. Score with the pure algorithm and store a snapshot.
 *
 * Snapshots are reused until the diary changes (fingerprint) or SNAPSHOT_TTL passes.
 */
const SNAPSHOT_TTL = 24 * 60 * 60 * 1000;
const NEW_FETCH_BUDGET = 60;
export const MIN_FILMS_FOR_RECS = 3;

type Snapshot = { recs: Recommendation[]; computedAt: string };

async function fingerprint(userId: string) {
  const agg = await db.watchEntry.aggregate({
    where: { userId },
    _count: true,
    _max: { updatedAt: true },
  });
  const wl = await db.watchlistItem.aggregate({
    where: { userId },
    _count: true,
    _max: { addedAt: true },
  });
  return createHash("sha1")
    .update(
      `${agg._count}|${agg._max.updatedAt?.toISOString()}|${wl._count}|${wl._max.addedAt?.toISOString()}`,
    )
    .digest("hex");
}

export async function getRecommendations(userId: string, opts: { force?: boolean } = {}) {
  const fp = await fingerprint(userId);
  const existing = await db.recommendationSnapshot.findUnique({ where: { userId } });
  const fresh =
    existing &&
    existing.fingerprint === fp &&
    Date.now() - existing.computedAt.getTime() < SNAPSHOT_TTL;
  const snapshot: Snapshot =
    fresh && !opts.force ? (existing.data as Snapshot) : await compute(userId, fp);
  return hydrate(snapshot);
}

async function compute(userId: string, fp: string): Promise<Snapshot> {
  const diary = await loadDiary(userId);
  if (diary.length < MIN_FILMS_FOR_RECS) return { recs: [], computedAt: new Date().toISOString() };

  const profile = buildTasteProfile(diary);
  const seeds = diary.map((d) => ({
    movie: d.movie,
    signal: profile.signals.get(d.movie.id) ?? 0,
  }));
  const watchlist = await db.watchlistItem.findMany({
    where: { userId },
    select: { movieId: true },
  });
  const exclude = new Set([...diary.map((d) => d.movie.id), ...watchlist.map((w) => w.movieId)]);

  const candidateIds = await gatherCandidates(profile, seeds, exclude);
  const cached = await ensureMoviesCached(candidateIds);
  const rows = await db.movie.findMany({
    where: { tmdbId: { in: [...cached] } },
    include: featureInclude,
  });

  const recs = recommend({
    profile,
    seeds,
    exclude,
    candidates: rows.map(toMovieFeatures),
    limit: 24,
  });
  const snapshot: Snapshot = { recs, computedAt: new Date().toISOString() };
  await db.recommendationSnapshot.upsert({
    where: { userId },
    create: { userId, fingerprint: fp, data: snapshot },
    update: { fingerprint: fp, data: snapshot, computedAt: new Date() },
  });
  return snapshot;
}

async function gatherCandidates(
  profile: ReturnType<typeof buildTasteProfile>,
  seeds: { movie: { id: number }; signal: number }[],
  exclude: Set<number>,
): Promise<number[]> {
  const ids = new Set<number>();
  const topSeeds = [...seeds]
    .sort((a, b) => b.signal - a.signal)
    .filter((s) => s.signal > 0)
    .slice(0, 6);
  const topGenres = topAffinities(profile, "genre", { limit: 2, minCount: 2 }).map((g) =>
    Number(g.key.slice(2)),
  );
  const topDirectors = topAffinities(profile, "director", { limit: 3, minCount: 2 }).map((d) =>
    Number(d.key.slice(2)),
  );

  const lists = await Promise.allSettled([
    ...topSeeds.map((s) => similarMovies(s.movie.id)),
    topGenres.length
      ? discoverMovies({ genres: topGenres, sort: "vote_average.desc" }).then((p) => p.results)
      : Promise.resolve([]),
    topGenres.length
      ? discoverMovies({ genres: topGenres.slice(0, 1), sort: "popularity.desc" }).then(
          (p) => p.results,
        )
      : Promise.resolve([]),
  ]);
  for (const l of lists) if (l.status === "fulfilled") for (const m of l.value) ids.add(m.tmdbId);

  // Films already in our cache by directors they love (free: no TMDB calls).
  if (topDirectors.length) {
    const byDirector = await db.movieCredit.findMany({
      where: { personId: { in: topDirectors }, role: "DIRECTOR" },
      select: { movieId: true },
      take: 60,
    });
    for (const c of byDirector) ids.add(c.movieId);
  }

  // Prefer candidates already cached, then spend the fetch budget on the rest.
  const all = [...ids].filter((id) => !exclude.has(id));
  const alreadyCached = new Set(
    (await db.movie.findMany({ where: { tmdbId: { in: all } }, select: { tmdbId: true } })).map(
      (m) => m.tmdbId,
    ),
  );
  return [
    ...all.filter((id) => alreadyCached.has(id)),
    ...all.filter((id) => !alreadyCached.has(id)).slice(0, NEW_FETCH_BUDGET),
  ];
}

/** Attach display data (title, poster) to the stored recommendations. */
async function hydrate(snapshot: Snapshot) {
  const movies = await db.movie.findMany({
    where: { tmdbId: { in: snapshot.recs.map((r) => r.movieId) } },
    select: {
      tmdbId: true,
      title: true,
      releaseDate: true,
      posterPath: true,
      backdropPath: true,
      overview: true,
    },
  });
  const byId = new Map(movies.map((m) => [m.tmdbId, m]));
  return {
    computedAt: snapshot.computedAt,
    items: snapshot.recs.flatMap((r) => {
      const m = byId.get(r.movieId);
      if (!m) return [];
      return [
        {
          ...r,
          movie: {
            tmdbId: m.tmdbId,
            title: m.title,
            year: m.releaseDate ? String(m.releaseDate.getUTCFullYear()) : null,
            posterPath: m.posterPath,
            backdropPath: m.backdropPath,
            overview: m.overview,
          },
        },
      ];
    }),
  };
}

export type RecommendationView = Awaited<ReturnType<typeof getRecommendations>>;
