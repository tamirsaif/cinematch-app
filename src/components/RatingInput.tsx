"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Interactive half-star rating. Each star has two hit areas (left half, right half), so
 * the value is 1..10. Keyboard: it's a radio group, so arrow keys step by half a star.
 * Clicking the current value again clears the rating.
 */
export function RatingInput({
  value,
  onChange,
  disabled,
  size = 28,
}: {
  value: number | null;
  onChange: (rating: number | null) => void;
  disabled?: boolean;
  size?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  function onKeyDown(e: React.KeyboardEvent) {
    const current = value ?? 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(10, current + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(current <= 1 ? null : current - 1);
    } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
      e.preventDefault();
      onChange(null);
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Your rating"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={disabled ? undefined : onKeyDown}
      onMouseLeave={() => setHover(null)}
      className={cn("inline-flex items-center gap-0.5 rounded-sm", disabled && "opacity-50")}
    >
      {Array.from({ length: 5 }, (_, star) => {
        const full = (star + 1) * 2;
        const half = full - 1;
        const fill = shown >= full ? 100 : shown >= half ? 50 : 0;
        return (
          <span key={star} className="relative inline-block" style={{ width: size, height: size }}>
            <StarShape size={size} fill={fill} />
            {[half, full].map((v, i) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={value === v}
                aria-label={`${v / 2} star${v === 2 ? "" : "s"}`}
                tabIndex={-1}
                disabled={disabled}
                onMouseEnter={() => setHover(v)}
                onFocus={() => setHover(v)}
                onBlur={() => setHover(null)}
                onClick={() => onChange(value === v ? null : v)}
                className={cn(
                  "absolute top-0 h-full w-1/2 cursor-pointer",
                  i === 0 ? "left-0" : "right-0",
                )}
              />
            ))}
          </span>
        );
      })}
      <span className="ml-2 w-8 text-sm text-muted tabular-nums" aria-hidden>
        {shown ? (shown / 2).toFixed(1) : ""}
      </span>
    </div>
  );
}

function StarShape({ size, fill }: { size: number; fill: number }) {
  const path = "M10 1.5l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L10 15l-5.3 2.8 1.1-5.9L1.4 7.8l6-.8z";
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="pointer-events-none">
      <path d={path} className="fill-line-strong" />
      <clipPath id={`clip-${fill}`}>
        <rect x="0" y="0" width={(fill / 100) * 20} height="20" />
      </clipPath>
      <path
        d={path}
        className="fill-accent transition-[clip-path]"
        clipPath={`url(#clip-${fill})`}
      />
    </svg>
  );
}
