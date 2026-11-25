import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "./Poster";
import { RatingStars } from "./RatingStars";
import { cn } from "@/lib/cn";

export type MovieCardData = {
  tmdbId: number;
  title: string;
  year: string | null;
  posterPath: string | null;
};

/**
 * The core building block of every grid and rail. The poster carries the card;
 * title and year sit underneath in a quiet hierarchy. Optional `rating` shows a
 * user's stars and `footer` lets callers add context such as a recommendation reason.
 */
export function MovieCard({
  movie,
  rating,
  footer,
  priority,
  className,
}: {
  movie: MovieCardData;
  rating?: number | null;
  footer?: ReactNode;
  priority?: boolean;
  className?: string;
}) {
  return (
    <article className={cn("group min-w-0", className)}>
      <Link href={`/movies/${movie.tmdbId}`} className="block focus-visible:outline-offset-4">
        <div className="transition-transform duration-500 ease-cinema group-hover:-translate-y-1">
          <Poster
            path={movie.posterPath}
            title={movie.title}
            priority={priority}
            className="shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] transition-shadow duration-500 group-hover:ring-accent/40"
          />
        </div>
        <h3 className="mt-3 truncate text-sm font-medium text-ink group-hover:text-accent-strong">
          {movie.title}
        </h3>
      </Link>
      <div className="mt-0.5 flex items-center gap-2 text-xs text-subtle">
        {movie.year && <span>{movie.year}</span>}
        {rating != null && <RatingStars rating={rating} size={11} />}
      </div>
      {footer && <div className="mt-1.5 text-xs leading-snug text-muted">{footer}</div>}
    </article>
  );
}

/** Responsive poster grid used by search, lists and profiles. */
export function MovieGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Horizontal scrolling rail for home-page style sections. */
export function MovieRail({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
      <div className="grid auto-cols-[42%] grid-flow-col gap-4 sm:auto-cols-[24%] md:auto-cols-[19%] lg:auto-cols-[calc((100%-5*1rem)/6)]">
        {children}
      </div>
    </div>
  );
}
