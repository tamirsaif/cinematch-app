import "server-only";
import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { TmdbError, mapSettled, tmdbGet } from "./client";
import { isMetaKeyword } from "@/algorithms/features";
import { storeMovieWith } from "./store";
import type { TmdbMovieDetails } from "./types";

/**
 * Cache-through access to TMDB movie details, stored in our own tables.
 *
 * - Missing movie: fetched from TMDB (details + credits + keywords in ONE request via
 *   append_to_response), stored, returned.
 * - Stale movie (older than STALE_AFTER): the cached copy is returned immediately and a
 *   refresh runs after the response is sent (`after()`), so readers never wait.
 * - TMDB's terms cap caching at 6 months: every read refreshes stale rows, and the daily
 *   cron prunes rows that nobody has read or used in PRUNE_AFTER.
 */
const DAY = 24 * 60 * 60 * 1000;
export const STALE_AFTER = 14 * DAY;
const PRUNE_AFTER = 150 * DAY;

const movieInclude = {
  genres: { include: { genre: true } },
  keywords: { include: { keyword: true } },
  credits: { include: { person: true }, orderBy: [{ role: "asc" }, { castOrder: "asc" }] },
} satisfies Prisma.MovieInclude;

export type MovieDetail = {
  tmdbId: number;
  title: string;
  originalTitle: string | null;
  releaseDate: Date | null;
  year: string | null;
  runtime: number | null;
  overview: string;
  tagline: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  originalLanguage: string | null;
  tmdbVoteAverage: number;
  tmdbVoteCount: number;
  tmdbPopularity: number;
  genres: { id: number; name: string }[];
  keywords: { id: number; name: string }[];
  directors: { id: number; name: string; profilePath: string | null }[];
  cast: {
    id: number;
    name: string;
    profilePath: string | null;
    character: string | null;
    order: number;
  }[];
};

type MovieRow = NonNullable<Awaited<ReturnType<typeof loadMovieRow>>>;

function loadMovieRow(tmdbId: number) {
  return db.movie.findUnique({ where: { tmdbId }, include: movieInclude });
}

function toDetail(row: MovieRow): MovieDetail {
  return {
    tmdbId: row.tmdbId,
    title: row.title,
    originalTitle: row.originalTitle,
    releaseDate: row.releaseDate,
    year: row.releaseDate ? String(row.releaseDate.getUTCFullYear()) : null,
    runtime: row.runtime,
    overview: row.overview,
    tagline: row.tagline,
    posterPath: row.posterPath,
    backdropPath: row.backdropPath,
    originalLanguage: row.originalLanguage,
    tmdbVoteAverage: row.tmdbVoteAverage,
    tmdbVoteCount: row.tmdbVoteCount,
    tmdbPopularity: row.tmdbPopularity,
    genres: row.genres.map((g) => ({ id: g.genre.id, name: g.genre.name })),
    keywords: row.keywords
      .map((k) => ({ id: k.keyword.id, name: k.keyword.name }))
      .filter((k) => !isMetaKeyword(k.name)),
    directors: row.credits
      .filter((c) => c.role === "DIRECTOR")
      .map((c) => ({
        id: c.person.tmdbId,
        name: c.person.name,
        profilePath: c.person.profilePath,
      })),
    cast: row.credits
      .filter((c) => c.role === "CAST")
      .map((c) => ({
        id: c.person.tmdbId,
        name: c.person.name,
        profilePath: c.person.profilePath,
        character: c.character,
        order: c.castOrder ?? 99,
      })),
  };
}

async function fetchDetails(tmdbId: number): Promise<TmdbMovieDetails | null> {
  try {
    return await tmdbGet<TmdbMovieDetails>(
      `/movie/${tmdbId}`,
      { append_to_response: "credits,keywords" },
      false,
    );
  } catch (e) {
    if (e instanceof TmdbError && e.status === 404) return null;
    throw e;
  }
}

/** Write one TMDB details response into the cache tables. */
export function storeMovie(details: TmdbMovieDetails) {
  return storeMovieWith(db, details);
}

// A detail page and a recommendation run can miss the same row concurrently.
// Share both the upstream request and the write within this server instance.
const pendingWrites = new Map<number, Promise<boolean>>();

function fetchAndStoreMovie(tmdbId: number): Promise<boolean> {
  const pending = pendingWrites.get(tmdbId);
  if (pending) return pending;

  const write = (async () => {
    const details = await fetchDetails(tmdbId);
    if (!details || details.adult) return false;
    await storeMovie(details);
    return true;
  })().finally(() => pendingWrites.delete(tmdbId));
  pendingWrites.set(tmdbId, write);
  return write;
}

function isStale(cachedAt: Date) {
  return Date.now() - cachedAt.getTime() > STALE_AFTER;
}

/** Full movie details for the movie page. Null when TMDB doesn't know the id. */
export async function getMovieDetail(tmdbId: number): Promise<MovieDetail | null> {
  const row = await loadMovieRow(tmdbId);
  if (row) {
    if (isStale(row.cachedAt)) {
      after(() =>
        fetchAndStoreMovie(tmdbId).catch((e) => console.error("TMDB refresh failed", tmdbId, e)),
      );
    }
    return toDetail(row);
  }
  if (!(await fetchAndStoreMovie(tmdbId))) return null;
  const stored = await loadMovieRow(tmdbId);
  return stored ? toDetail(stored) : null;
}

/**
 * Make sure every id has a cache row (needed before writing rows that reference movies,
 * and to get credits/keywords for recommendation candidates). Returns all cached ids
 * plus successful fetches, spending maxNew on missing ids in input order.
 */
export async function ensureMoviesCached(ids: number[], maxNew = ids.length): Promise<Set<number>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Set();
  const existing = await db.movie.findMany({
    where: { tmdbId: { in: unique } },
    select: { tmdbId: true },
  });
  const have = new Set(existing.map((m) => m.tmdbId));
  const missing = unique.filter((id) => !have.has(id)).slice(0, maxNew);

  const fetched = await mapSettled(missing, async (id) => {
    return (await fetchAndStoreMovie(id)) ? id : null;
  });
  for (const id of fetched) if (id !== null) have.add(id);
  return have;
}

export async function ensureMovieCached(id: number): Promise<boolean> {
  return (await ensureMoviesCached([id])).has(id);
}

/**
 * Delete cached movies nobody references (no diary entry, review, watchlist item or
 * favourite) that haven't been refreshed in PRUNE_AFTER. Referenced movies are kept and
 * refreshed on read, so nothing is served older than TMDB's 6-month limit.
 */
export async function pruneUnusedMovies(): Promise<number> {
  const cutoff = new Date(Date.now() - PRUNE_AFTER);
  const { count } = await db.movie.deleteMany({
    where: {
      cachedAt: { lt: cutoff },
      watchEntries: { none: {} },
      reviews: { none: {} },
      watchlistItems: { none: {} },
      favoritedBy: { none: {} },
    },
  });
  // Referenced but very old rows: refresh a batch per day.
  const old = await db.movie.findMany({
    where: { cachedAt: { lt: cutoff } },
    select: { tmdbId: true },
    take: 100,
  });
  await mapSettled(old, (m) => fetchAndStoreMovie(m.tmdbId));
  return count;
}
