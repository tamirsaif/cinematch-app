import Image from "next/image";
import { posterUrl, type PosterSize } from "@/lib/images";
import { cn } from "@/lib/cn";

/**
 * A movie poster at the standard 2:3 ratio. Without artwork it shows the title
 * set in Fraunces on a dark card, so missing posters still look intentional.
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
        "relative aspect-[2/3] overflow-hidden rounded-card bg-surface-2 ring-1 ring-white/5",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={`Poster for ${title}`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div className="flex h-full items-end p-3">
          <span className="font-display text-base leading-tight text-muted">{title}</span>
        </div>
      )}
    </div>
  );
}
