import { FadeImage } from "./ui/FadeImage";
import { posterUrl, type PosterSize } from "@/lib/images";
import { cn } from "@/lib/cn";

/**
 * A movie poster at the standard 2:3 ratio. While loading, the slot shimmers and the
 * image fades in. Without artwork it shows the title set in Fraunces, so missing
 * posters still look intentional.
 */
export function Poster({
  path,
  title,
  size = "w342",
  sizes = "(min-width: 1024px) 200px, (min-width: 640px) 25vw, 45vw",
  priority,
  className,
}: {
  path: string | null | undefined;
  title: string;
  size?: PosterSize;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const src = posterUrl(path, size);
  return (
    <div
      className={cn(
        // The hairline edge is drawn ABOVE the image (after:), so light posters keep a crisp border.
        "relative aspect-[2/3] overflow-hidden rounded-card after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-white/[0.07] after:ring-inset",
        src ? "skeleton" : "bg-surface-2",
        className,
      )}
    >
      {src ? (
        <FadeImage
          src={src}
          alt={`Poster for ${title}`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div className="flex h-full flex-col justify-between p-3">
          <span className="eyebrow text-[0.5625rem] text-subtle">No poster</span>
          <span className="font-display text-base leading-tight text-muted">{title}</span>
        </div>
      )}
    </div>
  );
}
