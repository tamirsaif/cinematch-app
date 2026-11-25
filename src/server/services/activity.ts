import "server-only";
import { db } from "@/server/db";
import { minimalProfileSelect } from "@/server/access";

/**
 * The home feed: recent diary entries of people the viewer follows with an ACCEPTED
 * follow. Pending requests never feed anything, so private accounts stay private.
 */
export async function getFollowingActivity(viewerId: string, limit = 30) {
  const rows = await db.watchEntry.findMany({
    where: { user: { followers: { some: { followerId: viewerId, status: "ACCEPTED" } } } },
    orderBy: [{ watchedAt: "desc" }],
    take: limit,
    select: {
      watchedAt: true,
      rating: true,
      user: { select: minimalProfileSelect },
      movie: { select: { tmdbId: true, title: true, releaseDate: true, posterPath: true } },
      review: { select: { body: true } },
    },
  });
  return rows.map((r) => ({
    at: r.watchedAt,
    rating: r.rating,
    user: r.user,
    movie: {
      tmdbId: r.movie.tmdbId,
      title: r.movie.title,
      year: r.movie.releaseDate ? String(r.movie.releaseDate.getUTCFullYear()) : null,
      posterPath: r.movie.posterPath,
    },
    reviewExcerpt: r.review ? r.review.body.slice(0, 220) : null,
  }));
}
