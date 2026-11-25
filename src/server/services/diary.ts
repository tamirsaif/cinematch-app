import "server-only";
import { db } from "@/server/db";
import { ensureMovieCached } from "@/server/tmdb/cache";
import { ServiceError } from "./errors";

/**
 * The viewer's own diary: watched state, ratings, reviews and the watchlist.
 * Every function here acts only on the signed-in user's own rows (userId comes from the
 * session, never from the client), so no access-policy check is needed for writes.
 *
 * Rules:
 * - A rating implies watched (rating lives on the watch entry).
 * - A review requires a watch entry; writing a review marks the film watched.
 * - Marking watched removes the film from the watchlist.
 * - Un-marking watched deletes the entry, its rating and its review.
 */

async function requireMovie(movieId: number) {
  if (!(await ensureMovieCached(movieId)))
    throw new ServiceError("We couldn't find that film.", "not_found");
}

/** Create the watch entry if needed and drop the film from the watchlist, atomically. */
async function upsertEntry(userId: string, movieId: number, rating?: number | null) {
  await db.$transaction([
    db.watchEntry.upsert({
      where: { userId_movieId: { userId, movieId } },
      create: { userId, movieId, rating: rating ?? null },
      update: rating === undefined ? {} : { rating },
    }),
    db.watchlistItem.deleteMany({ where: { userId, movieId } }),
  ]);
}

export async function markWatched(userId: string, movieId: number) {
  await requireMovie(movieId);
  await upsertEntry(userId, movieId);
}

export async function unmarkWatched(userId: string, movieId: number) {
  // Cascades to the review (composite FK). Favourites stay: you can favourite a film
  // you haven't logged.
  await db.watchEntry.deleteMany({ where: { userId, movieId } });
}

/** Set or clear a rating (1..10). Rating a film marks it watched. */
export async function setRating(userId: string, movieId: number, rating: number | null) {
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 10)) {
    throw new ServiceError("Ratings go from half a star to five stars.");
  }
  await requireMovie(movieId);
  await upsertEntry(userId, movieId, rating);
}

export async function saveReview(
  userId: string,
  movieId: number,
  body: string,
  rating?: number | null,
) {
  await requireMovie(movieId);
  await upsertEntry(userId, movieId, rating);
  return db.review.upsert({
    where: { userId_movieId: { userId, movieId } },
    create: { userId, movieId, body },
    update: { body },
    select: { id: true },
  });
}

export async function deleteReview(userId: string, movieId: number) {
  await db.review.deleteMany({ where: { userId, movieId } });
}

export async function addToWatchlist(userId: string, movieId: number) {
  const watched = await db.watchEntry.findUnique({
    where: { userId_movieId: { userId, movieId } },
    select: { userId: true },
  });
  if (watched) throw new ServiceError("You've already watched this film.", "conflict");
  await requireMovie(movieId);
  await db.watchlistItem.upsert({
    where: { userId_movieId: { userId, movieId } },
    create: { userId, movieId },
    update: {},
  });
}

export async function removeFromWatchlist(userId: string, movieId: number) {
  await db.watchlistItem.deleteMany({ where: { userId, movieId } });
}

/** The viewer's own state for one film (for the movie page action panel). */
export async function getViewerMovieState(userId: string, movieId: number) {
  const [entry, inWatchlist] = await Promise.all([
    db.watchEntry.findUnique({
      where: { userId_movieId: { userId, movieId } },
      select: {
        rating: true,
        watchedAt: true,
        review: { select: { id: true, body: true, updatedAt: true } },
      },
    }),
    db.watchlistItem.findUnique({
      where: { userId_movieId: { userId, movieId } },
      select: { addedAt: true },
    }),
  ]);
  return {
    watched: !!entry,
    rating: entry?.rating ?? null,
    watchedAt: entry?.watchedAt ?? null,
    review: entry?.review ?? null,
    inWatchlist: !!inWatchlist,
  };
}

export type ViewerMovieState = Awaited<ReturnType<typeof getViewerMovieState>>;
