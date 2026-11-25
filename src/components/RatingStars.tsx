import { cn } from "@/lib/cn";

/**
 * Read-only star display for a 1..10 rating (each point is half a star).
 * Uses a clipped overlay so half stars render crisply at any size.
 */
export function RatingStars({
  rating,
  size = 14,
  className,
}: {
  rating: number;
  size?: number;
  className?: string;
}) {
  const percent = (rating / 10) * 100;
  return (
    <span
      className={cn("relative inline-block leading-none", className)}
      role="img"
      aria-label={`${rating / 2} out of 5 stars`}
    >
      <Stars size={size} className="text-line-strong" />
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${percent}%` }}>
        <Stars size={size} className="text-accent" />
      </span>
    </span>
  );
}

function Stars({ size, className }: { size: number; className?: string }) {
  return (
    <span className={cn("flex", className)} aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="currentColor"
          className="shrink-0"
        >
          <path d="M10 1.5l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L10 15l-5.3 2.8 1.1-5.9L1.4 7.8l6-.8z" />
        </svg>
      ))}
    </span>
  );
}
