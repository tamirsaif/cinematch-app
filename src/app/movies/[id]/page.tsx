import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Poster } from "@/components/Poster";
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

  const backdrop = backdropUrl(movie.backdropPath, "w1280");
  const facts = [
    movie.year,
    formatRuntime(movie.runtime),
    movie.genres.map((g) => g.name).join(", "),
  ].filter(Boolean);

  return (
    <article>
      {/* Hero: the backdrop carries the page; a scrim keeps the text readable. */}
      <div className="grain relative isolate overflow-hidden">
        {backdrop && (
          <Image
            src={backdrop}
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-10 object-cover object-top opacity-55"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,var(--color-stage)_8%,transparent_70%),linear-gradient(to_right,var(--color-stage)_0%,transparent_60%)]" />
        <Container className="flex min-h-[26rem] items-end pt-32 pb-10 md:min-h-[34rem]">
          <div className="max-w-3xl animate-fade-up md:ml-[calc(220px+2.5rem)] lg:ml-[calc(240px+2.5rem)]">
            {movie.tagline && <p className="eyebrow mb-4 text-accent/90">{movie.tagline}</p>}
            <h1 className="font-display text-display-xl text-balance">{movie.title}</h1>
            <p className="mt-4 text-sm text-muted">{facts.join("  ·  ")}</p>
            {movie.directors.length > 0 && (
              <p className="mt-2 text-sm text-muted">
                Directed by{" "}
                {movie.directors.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && ", "}
                    <span className="text-ink">{d.name}</span>
                  </span>
                ))}
              </p>
            )}
          </div>
        </Container>
      </div>

      <Container className="grid gap-10 md:grid-cols-[220px_1fr] lg:grid-cols-[240px_1fr_300px]">
        <div className="hidden md:block">
          <Poster
            path={movie.posterPath}
            title={movie.title}
            size="w500"
            sizes="240px"
            priority
            className="-mt-24 shadow-2xl"
          />
        </div>

        <div className="min-w-0 space-y-12">
          <section>
            <p className="max-w-2xl text-lg leading-relaxed text-ink/90">
              {movie.overview || "No synopsis yet."}
            </p>
            {movie.keywords.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Themes">
                {movie.keywords.slice(0, 10).map((k) => (
                  <li
                    key={k.id}
                    className="rounded-full border border-line px-3 py-1 text-xs text-muted"
                  >
                    {k.name}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {movie.cast.length > 0 && (
            <section>
              <SectionHeading eyebrow="Cast" title="On screen" />
              <ul className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                {movie.cast.slice(0, 9).map((c) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
                      {c.profilePath && (
                        <Image
                          src={profileUrl(c.profilePath)!}
                          alt=""
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{c.name}</span>
                      {c.character && (
                        <span className="block truncate text-xs text-subtle">{c.character}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="reviews">
            <SectionHeading
              eyebrow="Reviews"
              title={
                plural(reviewPage.reviews.length, "review") + (reviewPage.nextCursor ? "+" : "")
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

        <aside className="space-y-6 md:col-start-2 lg:col-start-3 lg:row-start-1">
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
            <div className="rounded-card border border-line bg-surface/80 p-5 text-sm text-muted">
              <p>Log it, rate it, review it.</p>
              <LinkButton href={`/login?next=/movies/${movie.tmdbId}`} className="mt-4 w-full">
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
      </Container>

      {similar.length > 0 && (
        <Container className="mt-16">
          <SectionHeading eyebrow="If you liked this" title="More like it" />
          <MovieRail>
            {similar.map((m) => (
              <MovieCard key={m.tmdbId} movie={m} />
            ))}
          </MovieRail>
        </Container>
      )}
      <Container className="mt-6">
        <Link href="/discover" className="text-sm text-subtle hover:text-ink">
          ← Back to discover
        </Link>
      </Container>
    </article>
  );
}
