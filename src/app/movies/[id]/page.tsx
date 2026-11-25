import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Poster } from "@/components/Poster";
import { FadeImage } from "@/components/ui/FadeImage";
import { MovieCard, MovieRail } from "@/components/MovieCard";
import { ReviewCard } from "@/components/ReviewCard";
import { Container, SectionHeading } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { getViewer } from "@/server/auth/session";
import { getViewerMovieState } from "@/server/services/diary";
import {
  getCommunityStats,
  getMovieDetail,
  getSimilar,
  getVisibleReviews,
} from "@/server/services/movies";
import { backdropUrl, profileUrl } from "@/lib/images";
import { formatRuntime, plural } from "@/lib/format";
import { tmdbIdSchema } from "@/lib/validation";
import { MovieActions } from "./MovieActions";
import { CommunityRating } from "./CommunityRating";

async function loadMovie(idParam: string) {
  const id = tmdbIdSchema.safeParse(idParam);
  if (!id.success) notFound();
  const movie = await getMovieDetail(id.data);
  if (!movie) notFound();
  return movie;
}

export async function generateMetadata({ params }: PageProps<"/movies/[id]">): Promise<Metadata> {
  const { id } = await params;
  const movie = await loadMovie(id);
  return {
    title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
    description: movie.overview.slice(0, 160),
  };
}

export default async function MoviePage({ params, searchParams }: PageProps<"/movies/[id]">) {
  const { id } = await params;
  const { reviews: cursorParam } = await searchParams;
  const movie = await loadMovie(id);
  const viewer = await getViewer();
  const cursor = typeof cursorParam === "string" ? cursorParam : undefined;

  const [stats, reviewPage, similar, mine] = await Promise.all([
    getCommunityStats(movie.tmdbId),
    getVisibleReviews(movie.tmdbId, viewer?.id ?? null, cursor),
    getSimilar(movie.tmdbId),
    viewer ? getViewerMovieState(viewer.id, movie.tmdbId) : null,
  ]);

  const backdrop = backdropUrl(movie.backdropPath, "original");
  const facts = [movie.year, formatRuntime(movie.runtime)].filter(Boolean);
  const cmAverage = stats.average != null ? (stats.average / 2).toFixed(1) : null;

  return (
    <article className="-mt-16">
      {/* Hero: the backdrop carries the page, edge to edge under the header. Two scrims
          (from the bottom and from the left) keep the type readable on any image. */}
      <header className="grain relative isolate overflow-hidden">
        {backdrop ? (
          <FadeImage
            src={backdrop}
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover object-[center_20%]"
          />
        ) : (
          <div className="absolute inset-0 -z-20 bg-surface" />
        )}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_85%,transparent)_30%,transparent_75%),linear-gradient(to_right,color-mix(in_oklab,var(--color-stage)_80%,transparent)_0%,transparent_65%)]" />
        <div className="absolute inset-x-0 top-0 -z-10 h-32 bg-gradient-to-b from-stage/70 to-transparent" />

        <Container className="flex min-h-[30rem] items-end pt-28 pb-10 sm:min-h-[36rem] lg:min-h-[44rem] lg:pb-14">
          <div className="flex w-full items-end gap-5 sm:gap-8 lg:gap-12">
            <Poster
              path={movie.posterPath}
              title={movie.title}
              size="w500"
              sizes="(min-width: 1024px) 240px, (min-width: 640px) 180px, 104px"
              priority
              className="w-26 shrink-0 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] sm:w-44 lg:w-60"
            />
            <div className="min-w-0 flex-1 animate-fade-up pb-1">
              {movie.tagline && (
                <p className="eyebrow mb-4 hidden text-accent sm:block">{movie.tagline}</p>
              )}
              <h1 className="font-display text-[clamp(2rem,6vw,5.25rem)] leading-[0.95] tracking-[-0.025em] text-balance">
                {movie.title}
              </h1>
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink/75">
                {facts.map((f) => (
                  <span key={f}>{f}</span>
                ))}
                {movie.directors.length > 0 && (
                  <span>
                    <span className="text-ink/55">by </span>
                    {movie.directors.map((d) => d.name).join(", ")}
                  </span>
                )}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {movie.genres.slice(0, 3).map((g) => (
                  <Link
                    key={g.id}
                    href={`/discover?genre=${g.id}`}
                    className="rounded-full border border-white/15 bg-black/20 px-3 py-1 text-xs text-ink/85 backdrop-blur-sm transition-colors hover:border-white/30 hover:text-ink"
                  >
                    {g.name}
                  </Link>
                ))}
                <span className="ml-1 hidden items-center gap-4 text-sm sm:flex">
                  {cmAverage && (
                    <span title={`CineMatch average from ${stats.ratingCount} ratings`}>
                      <span className="text-accent">★</span>{" "}
                      <span className="font-medium tabular-nums">{cmAverage}</span>
                      <span className="text-ink/55"> CineMatch</span>
                    </span>
                  )}
                  {movie.tmdbVoteCount > 0 && (
                    <span title={`TMDB average from ${movie.tmdbVoteCount.toLocaleString()} votes`}>
                      <span className="font-medium tabular-nums">
                        {movie.tmdbVoteAverage.toFixed(1)}
                      </span>
                      <span className="text-ink/55"> TMDB</span>
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </Container>
      </header>

      <Container className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        {/* On phones the viewer's controls come first; on desktop they sit in a sticky column. */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
          {mine ? (
            <MovieActions
              movieId={movie.tmdbId}
              initial={{
                watched: mine.watched,
                rating: mine.rating,
                inWatchlist: mine.inWatchlist,
                review: mine.review?.body ?? null,
              }}
            />
          ) : (
            <div className="rounded-xl border border-line bg-surface/80 p-6">
              <p className="font-display text-xl">Seen it?</p>
              <p className="mt-1 text-sm text-muted">
                Rate it, review it, and let CineMatch learn your taste.
              </p>
              <LinkButton
                href={`/login?next=/movies/${movie.tmdbId}`}
                className="mt-5 w-full rounded-full"
              >
                Sign in to rate
              </LinkButton>
            </div>
          )}
          <CommunityRating
            stats={stats}
            tmdbAverage={movie.tmdbVoteAverage}
            tmdbCount={movie.tmdbVoteCount}
          />
        </aside>

        <div className="min-w-0 space-y-16 lg:col-start-1 lg:row-start-1">
          <section>
            <p className="eyebrow mb-4">Synopsis</p>
            <p className="max-w-[62ch] text-[1.0625rem] leading-[1.75] text-ink/90">
              {movie.overview || "No synopsis yet."}
            </p>
            {movie.keywords.length > 0 && (
              <ul className="mt-7 flex flex-wrap gap-2" aria-label="Themes">
                {movie.keywords.slice(0, 10).map((k) => (
                  <li key={k.id} className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">
                    {k.name}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {movie.cast.length > 0 && (
            <section>
              <SectionHeading eyebrow="Cast" title="On screen" />
              <ul
                className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
                aria-label="Cast"
              >
                {movie.cast.slice(0, 15).map((c) => (
                  <li key={c.id} className="w-28 shrink-0 snap-start">
                    <div className="skeleton relative aspect-[3/4] overflow-hidden rounded-card">
                      {c.profilePath ? (
                        <FadeImage
                          src={profileUrl(c.profilePath, "h632")!}
                          alt=""
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center bg-surface-2 font-display text-2xl text-subtle">
                          {c.name.slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-snug">{c.name}</p>
                    {c.character && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-subtle">
                        {c.character}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="reviews" className="scroll-mt-24">
            <SectionHeading
              eyebrow="Reviews"
              title={
                reviewPage.reviews.length
                  ? plural(reviewPage.reviews.length, "review") + (reviewPage.nextCursor ? "+" : "")
                  : "Reviews"
              }
            />
            {reviewPage.reviews.length === 0 ? (
              <EmptyState title="No reviews yet">
                {viewer
                  ? "Be the first to say something about it."
                  : "Sign in to write the first one."}
              </EmptyState>
            ) : (
              <div>
                {reviewPage.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </div>
            )}
            {reviewPage.nextCursor && (
              <div className="mt-6">
                <LinkButton
                  variant="secondary"
                  href={`/movies/${movie.tmdbId}?reviews=${reviewPage.nextCursor}#reviews`}
                >
                  Older reviews
                </LinkButton>
              </div>
            )}
          </section>
        </div>
      </Container>

      {similar.length > 0 && (
        <Container className="mt-24">
          <SectionHeading eyebrow="If you liked this" title="More like it" />
          <MovieRail>
            {similar.map((m) => (
              <MovieCard key={m.tmdbId} movie={m} />
            ))}
          </MovieRail>
        </Container>
      )}
    </article>
  );
}
