import Link from "next/link";
import { Avatar } from "./ui/Avatar";
import { RatingStars } from "./RatingStars";
import { Poster } from "./Poster";
import { timeAgo } from "@/lib/format";

export type ReviewCardData = {
  id: string;
  body: string;
  createdAt: Date;
  edited?: boolean;
  rating: number | null;
  author?: { username: string; displayName: string; avatarUrl: string | null };
  movie?: { tmdbId: number; title: string; year: string | null; posterPath: string | null };
};

/**
 * One review. On a movie page it shows the author; on a profile it shows the film.
 * Long reviews are collapsed with a native <details> (no JS needed).
 */
export function ReviewCard({ review }: { review: ReviewCardData }) {
  const long = review.body.length > 600;
  return (
    <article className="flex gap-4 border-b border-line py-6 last:border-0">
      {review.movie ? (
        <Link href={`/movies/${review.movie.tmdbId}`} className="w-16 shrink-0">
          <Poster
            path={review.movie.posterPath}
            title={review.movie.title}
            size="w185"
            sizes="64px"
          />
        </Link>
      ) : review.author ? (
        <Link href={`/u/${review.author.username}`} className="shrink-0">
          <Avatar
            name={review.author.displayName}
            seed={review.author.username}
            src={review.author.avatarUrl}
            size="md"
          />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {review.movie ? (
            <Link
              href={`/movies/${review.movie.tmdbId}`}
              className="font-display text-lg hover:text-accent-strong"
            >
              {review.movie.title}
              {review.movie.year && (
                <span className="ml-2 text-sm text-subtle">{review.movie.year}</span>
              )}
            </Link>
          ) : review.author ? (
            <Link
              href={`/u/${review.author.username}`}
              className="text-sm font-medium hover:text-accent-strong"
            >
              {review.author.displayName}
              <span className="ml-1.5 font-normal text-subtle">@{review.author.username}</span>
            </Link>
          ) : null}
          {review.rating != null && <RatingStars rating={review.rating} size={12} />}
          <time dateTime={review.createdAt.toISOString()} className="text-xs text-subtle">
            {timeAgo(review.createdAt)}
            {review.edited && " · edited"}
          </time>
        </header>
        {long ? (
          <details className="group mt-2">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <p className="line-clamp-6 text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink/90 group-open:hidden">
                {review.body}
              </p>
              <span className="mt-1 inline-block text-xs text-accent group-open:hidden">
                Read more
              </span>
            </summary>
            <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink/90">
              {review.body}
            </p>
          </details>
        ) : (
          <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink/90">
            {review.body}
          </p>
        )}
      </div>
    </article>
  );
}
