import { MIN_RATINGS_FOR_AVERAGE } from "@/server/services/movies";
import { plural } from "@/lib/format";

type Stats = {
  ratingCount: number;
  watchedCount: number;
  average: number | null;
  histogram: number[] | null;
};

/**
 * CineMatch average plus a ten-bar histogram (half-star buckets), like a light meter.
 * Hidden until enough people have rated so no individual rating can be inferred.
 */
export function CommunityRating({
  stats,
  tmdbAverage,
  tmdbCount,
}: {
  stats: Stats;
  tmdbAverage: number;
  tmdbCount: number;
}) {
  const max = Math.max(1, ...(stats.histogram ?? [1]));
  return (
    <div className="rounded-card border border-line p-5">
      <p className="eyebrow mb-4">On CineMatch</p>
      {stats.average != null && stats.histogram ? (
        <>
          <div className="flex items-end justify-between gap-4">
            <p className="font-display text-display-md leading-none">
              {(stats.average / 2).toFixed(1)}
              <span className="ml-1 text-base text-subtle">/ 5</span>
            </p>
            <div className="flex h-12 flex-1 items-end gap-[3px]" aria-hidden>
              {stats.histogram.map((count, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-[1px] bg-accent/70"
                  style={{ height: `${Math.max(4, (count / max) * 100)}%` }}
                />
              ))}
            </div>
          </div>
          <p className="mt-3 text-xs text-subtle">
            {plural(stats.ratingCount, "rating")} · {plural(stats.watchedCount, "person", "people")}{" "}
            watched
          </p>
        </>
      ) : (
        <p className="text-sm text-muted">
          {stats.ratingCount === 0
            ? "Nobody has rated this yet."
            : `An average appears after ${MIN_RATINGS_FOR_AVERAGE} ratings.`}
        </p>
      )}
      {tmdbCount > 0 && (
        <p className="mt-4 border-t border-line pt-4 text-xs text-subtle">
          TMDB users: {tmdbAverage.toFixed(1)} / 10 from {plural(tmdbCount, "vote")}
        </p>
      )}
    </div>
  );
}
