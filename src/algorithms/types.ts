/**
 * Plain data types the algorithms work on. Nothing here knows about Prisma, TMDB or
 * HTTP: services convert database rows into these shapes before calling an algorithm.
 */

export type Named = { id: number; name: string };

/** Everything an algorithm may know about a film. */
export type MovieFeatures = {
  id: number;
  title: string;
  year: number | null;
  runtime?: number | null;
  genres: Named[];
  keywords: Named[];
  directors: Named[];
  /** Billed cast, `order` 0 = lead. */
  cast: (Named & { order: number })[];
  /** TMDB popularity and vote stats, used only as a small prior. */
  popularity?: number;
  voteAverage?: number;
  voteCount?: number;
};

/** One film in a user's diary. `rating` is 1..10 (half stars) or null if unrated. */
export type DiaryItem = {
  movie: MovieFeatures;
  rating: number | null;
};

/** The five dimensions of taste. */
export type Dimension = "genre" | "keyword" | "director" | "actor" | "decade";

export const DIMENSIONS: Dimension[] = ["genre", "keyword", "director", "actor", "decade"];
