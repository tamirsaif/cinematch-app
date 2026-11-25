import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { buildTasteProfile, serializeAffinity, summarizeTaste } from "@/algorithms/taste";
import { viewingStats } from "@/algorithms/stats";
import type { DiaryItem, MovieFeatures } from "@/algorithms/types";
import { loadProfile } from "./profile-view";
import { ServiceError } from "./errors";

/**
 * Bridges the database and the pure algorithms: loads rows, converts them to
 * MovieFeatures / DiaryItem, and runs the algorithm.
 */

export const featureInclude = {
  genres: { select: { genre: { select: { id: true, name: true } } } },
  keywords: { select: { keyword: { select: { id: true, name: true } } } },
  credits: {
    select: { role: true, castOrder: true, person: { select: { tmdbId: true, name: true } } },
  },
} satisfies Prisma.MovieInclude;

type MovieWithFeatures = Prisma.MovieGetPayload<{ include: typeof featureInclude }>;

export function toMovieFeatures(m: MovieWithFeatures): MovieFeatures {
  return {
    id: m.tmdbId,
    title: m.title,
    year: m.releaseDate ? m.releaseDate.getUTCFullYear() : null,
    runtime: m.runtime,
    genres: m.genres.map((g) => g.genre),
    keywords: m.keywords.map((k) => k.keyword),
    directors: m.credits
      .filter((c) => c.role === "DIRECTOR")
      .map((c) => ({ id: c.person.tmdbId, name: c.person.name })),
    cast: m.credits
      .filter((c) => c.role === "CAST")
      .map((c) => ({ id: c.person.tmdbId, name: c.person.name, order: c.castOrder ?? 99 })),
    popularity: m.tmdbPopularity,
    voteAverage: m.tmdbVoteAverage,
    voteCount: m.tmdbVoteCount,
  };
}

/** A user's whole diary with features. Cached per request (profile + compatibility share it). */
export const loadDiary = cache(async (userId: string): Promise<DiaryItem[]> => {
  const rows = await db.watchEntry.findMany({
    where: { userId },
    select: { rating: true, movie: { include: featureInclude } },
  });
  return rows.map((r) => ({ rating: r.rating, movie: toMovieFeatures(r.movie) }));
});

/**
 * The taste section of a profile. Checks access itself: taste is part of the full
 * profile, so private accounts reveal it only to accepted followers and the owner.
 */
export async function getTasteView(username: string, viewerId: string | null) {
  const loaded = await loadProfile(username, viewerId);
  if (!loaded) throw new ServiceError("No such user.", "not_found");
  if (!loaded.access.canViewFull) throw new ServiceError("This account is private.", "forbidden");

  const diary = await loadDiary(loaded.profile.id);
  const profile = buildTasteProfile(diary);
  const summary = summarizeTaste(profile, diary);
  return {
    summary: {
      headline: summary.headline,
      traits: summary.traits,
      sufficient: summary.sufficient,
      top: Object.fromEntries(
        Object.entries(summary.top).map(([k, v]) => [k, v.map(serializeAffinity)]),
      ),
      dislikes: summary.dislikes.map(serializeAffinity),
    },
    stats: viewingStats(diary),
  };
}

export type TasteView = Awaited<ReturnType<typeof getTasteView>>;
