import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MovieCard, MovieGrid } from "@/components/MovieCard";
import { Pagination } from "@/components/Pagination";
import { Container, SectionHeading } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { discoverMovies, movieGenres, trendingMovies } from "@/server/tmdb/lists";
import {
  DECADES,
  SORTS,
  discoverHref,
  parseDiscoverParams,
  type DiscoverParams,
} from "@/lib/discover-params";
import { backdropUrl } from "@/lib/images";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  const params = parseDiscoverParams(await searchParams);
  const filtered =
    params.genres.length > 0 || params.yearFrom || params.sort !== "popular" || params.page > 1;

  const [genres, results, trending] = await Promise.all([
    movieGenres().catch(() => []),
    discoverMovies({ ...params, sort: SORTS[params.sort].tmdb }).catch(() => null),
    filtered ? Promise.resolve([]) : trendingMovies("week").catch(() => []),
  ]);
  const feature = trending[0];

  return (
    <div className={cn(feature && "-mt-16")}>
      {feature && (
        <Link
          href={`/movies/${feature.tmdbId}`}
          className="group grain relative isolate block overflow-hidden"
        >
          {feature.backdropPath && (
            <Image
              src={backdropUrl(feature.backdropPath)!}
              alt=""
              fill
              priority
              sizes="100vw"
              className="-z-20 object-cover object-[center_25%] transition-transform duration-[2s] ease-cinema group-hover:scale-[1.02]"
            />
          )}
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_80%,transparent)_30%,transparent_75%),linear-gradient(to_right,color-mix(in_oklab,var(--color-stage)_75%,transparent),transparent_60%)]" />
          <div className="absolute inset-x-0 top-0 -z-10 h-32 bg-gradient-to-b from-stage/70 to-transparent" />
          <Container className="flex min-h-[28rem] items-end pt-28 pb-12 md:min-h-[38rem] lg:min-h-[44rem]">
            <div className="max-w-2xl animate-fade-up">
              <p className="eyebrow mb-4 text-accent">#1 trending this week</p>
              <h1 className="font-display text-[clamp(2.5rem,6vw,5.5rem)] leading-[0.95] tracking-[-0.025em] text-balance">
                {feature.title}
              </h1>
              <p className="mt-5 line-clamp-2 max-w-xl text-ink/75 sm:text-lg">
                {feature.overview}
              </p>
              <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-stage transition-transform group-hover:translate-x-0.5">
                See the film <span aria-hidden>→</span>
              </span>
            </div>
          </Container>
        </Link>
      )}

      <Container className={cn(!feature && "pt-16")}>
        {!feature && (
          <div className="mb-10">
            <p className="eyebrow mb-3">Discover</p>
            <h1 className="font-display text-display-lg">Find your next film</h1>
          </div>
        )}

        {!filtered && trending.length > 1 && (
          <section className="mt-12">
            <SectionHeading eyebrow="Now" title="Trending" />
            <MovieGrid>
              {trending.slice(1, 13).map((m, i) => (
                <MovieCard key={m.tmdbId} movie={m} priority={i < 6} />
              ))}
            </MovieGrid>
          </section>
        )}

        <section className="mt-16" aria-labelledby="browse">
          <h2 id="browse" className="sr-only">
            Browse
          </h2>
          <Filters params={params} genres={genres} />
          <div className="mt-10">
            {!results ? (
              <EmptyState title="Film data is unavailable">
                We couldn&rsquo;t reach TMDB just now. Please try again shortly.
              </EmptyState>
            ) : results.results.length === 0 ? (
              <EmptyState title="Nothing matches those filters">
                Try widening the years or removing a genre.
              </EmptyState>
            ) : (
              <>
                <MovieGrid>
                  {results.results.map((m) => (
                    <MovieCard key={m.tmdbId} movie={m} />
                  ))}
                </MovieGrid>
                <Pagination
                  page={results.page}
                  totalPages={results.totalPages}
                  href={(page) => discoverHref({ ...params, page })}
                />
              </>
            )}
          </div>
        </section>
      </Container>
    </div>
  );
}

/** Filter chips are plain links, so every filtered view is a URL. */
function Filters({
  params,
  genres,
}: {
  params: DiscoverParams;
  genres: { id: number; name: string }[];
}) {
  const chip = (active: boolean) =>
    cn(
      "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors",
      active
        ? "border-accent bg-accent-soft text-accent-strong"
        : "border-line text-muted hover:border-line-strong hover:text-ink",
    );
  const toggleGenre = (id: number) =>
    params.genres.includes(id)
      ? params.genres.filter((g) => g !== id)
      : [...params.genres, id].slice(-3);
  const decade = params.yearFrom && params.yearTo === params.yearFrom + 9 ? params.yearFrom : null;

  return (
    <div className="space-y-5">
      <div
        className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="group"
        aria-label="Sort"
      >
        <span className="eyebrow mr-2 w-16 shrink-0">Sort</span>
        {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((key) => (
          <Link
            key={key}
            href={discoverHref({ ...params, sort: key, page: 1 })}
            className={chip(params.sort === key)}
            aria-current={params.sort === key || undefined}
          >
            {SORTS[key].label}
          </Link>
        ))}
      </div>
      <div
        className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="group"
        aria-label="Decade"
      >
        <span className="eyebrow mr-2 w-16 shrink-0">Decade</span>
        <Link
          href={discoverHref({ ...params, yearFrom: undefined, yearTo: undefined, page: 1 })}
          className={chip(!params.yearFrom)}
        >
          Any
        </Link>
        {DECADES.map((d) => (
          <Link
            key={d}
            href={discoverHref({ ...params, yearFrom: d, yearTo: d + 9, page: 1 })}
            className={chip(decade === d)}
            aria-current={decade === d || undefined}
          >
            {d}s
          </Link>
        ))}
      </div>
      {genres.length > 0 && (
        <div
          className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          role="group"
          aria-label="Genres"
        >
          <span className="eyebrow mr-2 w-16 shrink-0">Genre</span>
          {genres.map((g) => (
            <Link
              key={g.id}
              href={discoverHref({ ...params, genres: toggleGenre(g.id), page: 1 })}
              className={chip(params.genres.includes(g.id))}
              aria-current={params.genres.includes(g.id) || undefined}
            >
              {g.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
