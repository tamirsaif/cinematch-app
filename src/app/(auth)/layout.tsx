import type { ReactNode } from "react";
import { FadeImage } from "@/components/ui/FadeImage";
import { trendingMovies } from "@/server/tmdb/lists";
import { backdropUrl } from "@/lib/images";

/**
 * Auth pages: the form on the left, and on large screens a still from one of this
 * week's trending films on the right, credited like a festival programme. If TMDB is
 * unreachable the form simply stands alone.
 */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const still = await trendingMovies("week")
    .then((list) => list.find((m) => m.backdropPath))
    .catch(() => null);

  return (
    <div className="grid min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex items-center justify-center px-4 py-16 sm:py-24">
        <div className="w-full max-w-sm animate-fade-up">{children}</div>
      </div>
      {still?.backdropPath && (
        <aside
          className="relative isolate m-3 hidden overflow-hidden rounded-2xl lg:block"
          aria-hidden
        >
          <FadeImage
            src={backdropUrl(still.backdropPath, "original")!}
            alt=""
            fill
            sizes="55vw"
            className="-z-20 object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,color-mix(in_oklab,var(--color-stage)_85%,transparent),transparent_45%)]" />
          <div className="absolute inset-x-0 bottom-0 p-10">
            <p className="eyebrow text-ink/60">Now trending</p>
            <p className="mt-2 font-display text-3xl">{still.title}</p>
            {still.year && <p className="mt-1 text-sm text-ink/60">{still.year}</p>}
          </div>
        </aside>
      )}
    </div>
  );
}
