import "server-only";
import { cache } from "react";
import { db } from "@/server/db";
import { getProfileAccess, minimalProfileSelect, type ProfileAccess } from "@/server/access";
import { ServiceError } from "./errors";

/**
 * Reading another user's profile. Every function here resolves the access policy
 * ITSELF (from the username and the viewer id) instead of trusting a caller, so a page
 * can't accidentally fetch private data by forgetting a check.
 */

export const PAGE_SIZE = 24;

/** Profile + access, cached per request so the layout and the tab share one lookup. */
export const loadProfile = cache(async (username: string, viewerId: string | null) => {
  const profile = await db.profile.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      ...minimalProfileSelect,
      bio: true,
      watchlistVisibility: true,
      createdAt: true,
    },
  });
  if (!profile) return null;
  const access = await getProfileAccess(viewerId, profile);
  const [followers, following] = await Promise.all([
    db.follow.count({ where: { followingId: profile.id, status: "ACCEPTED" } }),
    db.follow.count({ where: { followerId: profile.id, status: "ACCEPTED" } }),
  ]);
  return { profile, access, counts: { followers, following } };
});

type Loaded = NonNullable<Awaited<ReturnType<typeof loadProfile>>>;

/**
 * What the profile header may show. The minimal card (product decision): username,
 * display name, avatar, follower counts. Bio only with full access.
 */
export function profileHeaderDto({ profile, access, counts }: Loaded) {
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.displayName,
    avatarUrl: profile.avatarUrl,
    isPrivate: profile.isPrivate,
    counts,
    access,
    bio: access.canViewFull ? profile.bio : null,
    joinedAt: access.canViewFull ? profile.createdAt : null,
  };
}

async function requireAccess(
  username: string,
  viewerId: string | null,
  check: keyof ProfileAccess,
) {
  const loaded = await loadProfile(username, viewerId);
  if (!loaded) throw new ServiceError("No such user.", "not_found");
  if (!loaded.access[check]) throw new ServiceError("This account is private.", "forbidden");
  return loaded;
}

const movieCardSelect = { tmdbId: true, title: true, releaseDate: true, posterPath: true } as const;

function toCard(m: {
  tmdbId: number;
  title: string;
  releaseDate: Date | null;
  posterPath: string | null;
}) {
  return {
    tmdbId: m.tmdbId,
    title: m.title,
    year: m.releaseDate ? String(m.releaseDate.getUTCFullYear()) : null,
    posterPath: m.posterPath,
  };
}

export async function getFavorites(username: string, viewerId: string | null) {
  const { profile } = await requireAccess(username, viewerId, "canViewFull");
  const [movies, people] = await Promise.all([
    db.favoriteMovie.findMany({
      where: { userId: profile.id },
      orderBy: { position: "asc" },
      select: { movie: { select: movieCardSelect } },
    }),
    db.favoritePerson.findMany({
      where: { userId: profile.id },
      orderBy: [{ kind: "asc" }, { position: "asc" }],
      select: { kind: true, person: { select: { tmdbId: true, name: true, profilePath: true } } },
    }),
  ]);
  return {
    movies: movies.map((f) => toCard(f.movie)),
    directors: people.filter((p) => p.kind === "DIRECTOR").map((p) => p.person),
    actors: people.filter((p) => p.kind === "ACTOR").map((p) => p.person),
  };
}

/** Watched films, newest first, with ratings. Cursor = "<iso date>_<movieId>". */
export async function getDiary(
  username: string,
  viewerId: string | null,
  cursor?: string,
  ratedOnly = false,
) {
  const { profile } = await requireAccess(username, viewerId, "canViewActivity");
  const after = parseCursor(cursor);
  const rows = await db.watchEntry.findMany({
    where: {
      userId: profile.id,
      ...(ratedOnly ? { rating: { not: null } } : {}),
      ...(after
        ? {
            OR: [
              { watchedAt: { lt: after.date } },
              { watchedAt: after.date, movieId: { lt: after.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ watchedAt: "desc" }, { movieId: "desc" }],
    take: PAGE_SIZE + 1,
    select: {
      rating: true,
      watchedAt: true,
      movieId: true,
      movie: { select: movieCardSelect },
      review: { select: { id: true } },
    },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    entries: page.map((r) => ({
      movie: toCard(r.movie),
      rating: r.rating,
      watchedAt: r.watchedAt,
      reviewed: !!r.review,
    })),
    nextCursor:
      rows.length > PAGE_SIZE && last ? `${last.watchedAt.toISOString()}_${last.movieId}` : null,
  };
}

export async function getWatchlist(username: string, viewerId: string | null, cursor?: string) {
  const { profile } = await requireAccess(username, viewerId, "canViewWatchlist");
  const after = parseCursor(cursor);
  const rows = await db.watchlistItem.findMany({
    where: {
      userId: profile.id,
      ...(after
        ? {
            OR: [
              { addedAt: { lt: after.date } },
              { addedAt: after.date, movieId: { lt: after.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ addedAt: "desc" }, { movieId: "desc" }],
    take: PAGE_SIZE + 1,
    select: { addedAt: true, movieId: true, movie: { select: movieCardSelect } },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    items: page.map((r) => toCard(r.movie)),
    nextCursor:
      rows.length > PAGE_SIZE && last ? `${last.addedAt.toISOString()}_${last.movieId}` : null,
  };
}

export async function getUserReviews(username: string, viewerId: string | null, cursor?: string) {
  const { profile } = await requireAccess(username, viewerId, "canViewActivity");
  const rows = await db.review.findMany({
    where: { userId: profile.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 20 + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      body: true,
      createdAt: true,
      updatedAt: true,
      movie: { select: movieCardSelect },
      entry: { select: { rating: true } },
    },
  });
  const page = rows.slice(0, 20);
  return {
    reviews: page.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt,
      edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
      rating: r.entry.rating,
      movie: toCard(r.movie),
    })),
    nextCursor: rows.length > 20 ? page[page.length - 1].id : null,
  };
}

/** Followers or following of a user. Entries are minimal cards; the list itself needs full access. */
export async function getFollowList(
  username: string,
  viewerId: string | null,
  which: "followers" | "following",
) {
  const { profile } = await requireAccess(username, viewerId, "canViewFollowLists");
  const rows = await db.follow.findMany({
    where:
      which === "followers"
        ? { followingId: profile.id, status: "ACCEPTED" }
        : { followerId: profile.id, status: "ACCEPTED" },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      follower: { select: minimalProfileSelect },
      following: { select: minimalProfileSelect },
    },
  });
  return rows.map((r) => (which === "followers" ? r.follower : r.following));
}

function parseCursor(cursor?: string): { date: Date; id: number } | null {
  if (!cursor) return null;
  const [iso, id] = cursor.split("_");
  const date = new Date(iso);
  const n = Number(id);
  return Number.isNaN(date.getTime()) || !Number.isInteger(n) ? null : { date, id: n };
}

/**
 * Backdrop for the profile banner: the user's #1 favourite film (or, failing that, their
 * highest-rated one). Part of the full profile, so it's only returned with full access;
 * a private profile's banner would reveal their taste.
 */
export async function getProfileBanner(
  username: string,
  viewerId: string | null,
): Promise<string | null> {
  const loaded = await loadProfile(username, viewerId);
  if (!loaded?.access.canViewFull) return null;
  const fav = await db.favoriteMovie.findFirst({
    where: { userId: loaded.profile.id, movie: { backdropPath: { not: null } } },
    orderBy: { position: "asc" },
    select: { movie: { select: { backdropPath: true } } },
  });
  if (fav) return fav.movie.backdropPath;
  const top = await db.watchEntry.findFirst({
    where: {
      userId: loaded.profile.id,
      rating: { not: null },
      movie: { backdropPath: { not: null } },
    },
    orderBy: [{ rating: "desc" }, { watchedAt: "desc" }],
    select: { movie: { select: { backdropPath: true } } },
  });
  return top?.movie.backdropPath ?? null;
}
