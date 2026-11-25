import "server-only";
import { db } from "@/server/db";
import { minimalProfileSelect, visibleProfileWhere } from "@/server/access";
import { getMovieDetail } from "@/server/tmdb/cache";
import { similarMovies } from "@/server/tmdb/lists";

/** Below this many ratings we don't show a CineMatch average (see ARCHITECTURE.md §5). */
export const MIN_RATINGS_FOR_AVERAGE = 3;
export const REVIEWS_PAGE_SIZE = 20;

export { getMovieDetail };

/**
 * Community rating for a film: an aggregate over ALL users. An average reveals no
 * individual's rating once enough people contribute, so private accounts count too.
 */
export async function getCommunityStats(movieId: number) {
  const [agg, watchedCount, distribution] = await Promise.all([
    db.watchEntry.aggregate({
      where: { movieId, rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    }),
    db.watchEntry.count({ where: { movieId } }),
    db.watchEntry.groupBy({
      by: ["rating"],
      where: { movieId, rating: { not: null } },
      _count: { _all: true },
    }),
  ]);
  const ratingCount = agg._count.rating;
  const enough = ratingCount >= MIN_RATINGS_FOR_AVERAGE;
  const histogram = Array.from(
    { length: 10 },
    (_, i) => distribution.find((d) => d.rating === i + 1)?._count._all ?? 0,
  );
  return {
    ratingCount,
    watchedCount,
    average: enough ? agg._avg.rating : null,
    histogram: enough ? histogram : null,
  };
}

/**
 * Reviews of a film that this viewer may see: authors who are public, the viewer, or
 * private accounts the viewer follows (ACCEPTED). Cursor-paginated, newest first.
 */
export async function getVisibleReviews(movieId: number, viewerId: string | null, cursor?: string) {
  const rows = await db.review.findMany({
    where: { movieId, user: visibleProfileWhere(viewerId) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: REVIEWS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      body: true,
      createdAt: true,
      updatedAt: true,
      user: { select: minimalProfileSelect },
      entry: { select: { rating: true } },
    },
  });
  const hasMore = rows.length > REVIEWS_PAGE_SIZE;
  const page = rows.slice(0, REVIEWS_PAGE_SIZE);
  return {
    reviews: page.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt,
      edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
      rating: r.entry.rating,
      author: r.user,
    })),
    nextCursor: hasMore ? page[page.length - 1].id : null,
  };
}

export type VisibleReview = Awaited<ReturnType<typeof getVisibleReviews>>["reviews"][number];

/** "More like this" for the movie page. TMDB's list, minus nothing: it's not personal. */
export async function getSimilar(movieId: number) {
  try {
    return (await similarMovies(movieId)).filter((m) => m.tmdbId !== movieId).slice(0, 12);
  } catch {
    return [];
  }
}
