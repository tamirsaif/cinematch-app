import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Profile picture. With no uploaded image we draw the user's initials on a tone
 * picked deterministically from their username, so each person keeps the same colour.
 */
const TONES = ["#3b2f22", "#2e3328", "#3a2a2a", "#2a2f38", "#352c3a", "#33301f"];

function toneFor(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toUpperCase();
}

const SIZES = { xs: 24, sm: 32, md: 44, lg: 72, xl: 128 } as const;

export function Avatar({
  name,
  seed,
  src,
  size = "md",
  className,
}: {
  name: string;
  seed?: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const px = SIZES[size];
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-line",
        className,
      )}
      style={{ width: px, height: px, background: src ? undefined : toneFor(seed ?? name) }}
    >
      {src ? (
        <Image src={src} alt="" fill sizes={`${px}px`} className="object-cover" />
      ) : (
        <span
          aria-hidden
          className="font-display text-ink/90 select-none"
          style={{ fontSize: Math.max(10, px * 0.38) }}
        >
          {initialsOf(name)}
        </span>
      )}
      <span className="sr-only">{name}</span>
    </span>
  );
}
