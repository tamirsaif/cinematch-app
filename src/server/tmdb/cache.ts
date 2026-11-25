import "server-only";
import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { TmdbError, mapSettled, tmdbGet } from "./client";
import { mapCredits, mapKeywords, parseDate } from "./mappers";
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
    keywords: row.keywords.map((k) => ({ id: k.keyword.id, name: k.keyword.name })),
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

/** Write one TMDB details response into the cache tables, replacing old join rows. */
export async function storeMovie(details: TmdbMovieDetails): Promise<void> {
  const credits = mapCredits(details);
  const keywords = mapKeywords(details);
  const movieData = {
    title: details.title,
    originalTitle: details.original_title ?? null,
    releaseDate: parseDate(details.release_date),
    runtime: details.runtime || null,
    overview: details.overview ?? "",
    tagline: details.tagline || null,
    posterPath: details.poster_path,
    backdropPath: details.backdrop_path,
    originalLanguage: details.original_language ?? null,
    tmdbVoteAverage: details.vote_average ?? 0,
    tmdbVoteCount: details.vote_count ?? 0,
    tmdbPopularity: details.popularity ?? 0,
    cachedAt: new Date(),
  };

  await db.$transaction(async (tx) => {
    await tx.movie.upsert({
      where: { tmdbId: details.id },
      create: { tmdbId: details.id, ...movieData },
      update: movieData,
    });
    // Lookup tables: insert anything new, keep what exists.
    await tx.genre.createMany({
      data: details.genres.map((g) => ({ id: g.id, name: g.name })),
      skipDuplicates: true,
    });
    await tx.keyword.createMany({ data: keywords, skipDuplicates: true });
    await tx.person.createMany({
      data: credits.map((c) => ({
        tmdbId: c.personId,
        name: c.name,
        profilePath: c.profilePath,
        department: c.department,
      })),
      skipDuplicates: true,
    });
    // Join tables: replace wholesale so removed credits/genres disappear on refresh.
    await tx.movieGenre.deleteMany({ where: { movieId: details.id } });
    await tx.movieKeyword.deleteMany({ where: { movieId: details.id } });
    await tx.movieCredit.deleteMany({ where: { movieId: details.id } });
    await tx.movieGenre.createMany({
      data: details.genres.map((g) => ({ movieId: details.id, genreId: g.id })),
    });
    await tx.movieKeyword.createMany({
      data: keywords.map((k) => ({ movieId: details.id, keywordId: k.id })),
    });
    await tx.movieCredit.createMany({
      data: credits.map((c) => ({
        movieId: details.id,
        personId: c.personId,
        role: c.role,
        castOrder: c.castOrder,
        character: c.character,
      })),
    });
  });
}

async function refreshMovie(tmdbId: number) {
  const details = await fetchDetails(tmdbId);
  if (details) await storeMovie(details);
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
        refreshMovie(tmdbId).catch((e) => console.error("TMDB refresh failed", tmdbId, e)),
      );
    }
    return toDetail(row);
  }
  const details = await fetchDetails(tmdbId);
  if (!details || details.adult) return null;
  await storeMovie(details);
  const stored = await loadMovieRow(tmdbId);
  return stored ? toDetail(stored) : null;
}

/**
 * Make sure every id has a cache row (needed before writing rows that reference movies,
 * and to get credits/keywords for recommendation candidates). Returns the ids that exist.
 */
export async function ensureMoviesCached(ids: number[]): Promise<Set<number>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Set();
  const existing = await db.movie.findMany({
    where: { tmdbId: { in: unique } },
    select: { tmdbId: true },
  });
  const have = new Set(existing.map((m) => m.tmdbId));
  const missing = unique.filter((id) => !have.has(id));

  const fetched = await mapSettled(missing, async (id) => {
    const details = await fetchDetails(id);
    if (!details || details.adult) return null;
    await storeMovie(details);
    return id;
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
  await mapSettled(old, (m) => refreshMovie(m.tmdbId));
  return count;
}
