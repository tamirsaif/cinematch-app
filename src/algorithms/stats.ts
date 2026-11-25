/**
 * Viewing statistics for the profile: plain counting, no modelling.
 */
import type { DiaryItem } from "./types";
import { decadeOf } from "./features";

export type ViewingStats = {
  films: number;
  rated: number;
  hours: number;
  meanRating: number | null;
  /** Count of ratings 1..10 (index 0 = rating 1). */
  ratingHistogram: number[];
  /** Films per decade of release, oldest first, with mean rating per decade. */
  decades: { decade: number; films: number; meanRating: number | null }[];
  /** Most-watched genres with share of all films. */
  genres: { name: string; films: number; share: number }[];
};

export function viewingStats(diary: DiaryItem[]): ViewingStats {
  const ratings = diary.flatMap((d) => (d.rating === null ? [] : [d.rating]));
  const histogram = Array.from({ length: 10 }, () => 0);
  for (const r of ratings) histogram[r - 1]++;

  const decades = new Map<number, { films: number; sum: number; n: number }>();
  const genres = new Map<string, number>();
  let minutes = 0;
  for (const d of diary) {
    minutes += d.movie.runtime ?? 0;
    const dec = decadeOf(d.movie.year);
    if (dec !== null) {
      const cur = decades.get(dec) ?? { films: 0, sum: 0, n: 0 };
      cur.films++;
      if (d.rating !== null) {
        cur.sum += d.rating;
        cur.n++;
      }
      decades.set(dec, cur);
    }
    for (const g of d.movie.genres) genres.set(g.name, (genres.get(g.name) ?? 0) + 1);
  }

  return {
    films: diary.length,
    rated: ratings.length,
    hours: Math.round(minutes / 60),
    meanRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
    ratingHistogram: histogram,
    decades: [...decades.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([decade, v]) => ({ decade, films: v.films, meanRating: v.n ? v.sum / v.n : null })),
    genres: [...genres.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, films]) => ({ name, films, share: diary.length ? films / diary.length : 0 })),
  };
}
