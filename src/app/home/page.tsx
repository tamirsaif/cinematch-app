import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Container, SectionHeading } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { MovieCard, MovieGrid } from "@/components/MovieCard";
import { Poster } from "@/components/Poster";
import { Avatar } from "@/components/ui/Avatar";
import { RatingStars } from "@/components/RatingStars";
import { requireViewer } from "@/server/auth/session";
import { getRecommendations, MIN_FILMS_FOR_RECS } from "@/server/services/recommendations";
import { getFollowingActivity } from "@/server/services/activity";
import { pendingRequestCount } from "@/server/services/follows";
import { describeReason } from "@/algorithms/recommend";
import { timeAgo } from "@/lib/format";
import { backdropUrl } from "@/lib/images";
import { FadeImage } from "@/components/ui/FadeImage";

export const metadata: Metadata = { title: "Home" };

export default async function HomeFeedPage() {
  const viewer = await requireViewer("/home");
  const requests = viewer.isPrivate ? await pendingRequestCount(viewer.id) : 0;
  return (
    <Container className="py-14">
      <p className="eyebrow mb-3">Tonight</p>
      <h1 className="font-display text-display-lg">Welcome back, {viewer.displayName}.</h1>
      {requests > 0 && (
        <Link
          href="/requests"
          className="mt-4 inline-block text-sm text-accent hover:text-accent-strong"
        >
          {requests} follow request{requests === 1 ? "" : "s"} waiting →
        </Link>
      )}

      <section className="mt-14">
        <SectionHeading eyebrow="For you" title="Recommended" />
        <Suspense fallback={<RecsSkeleton />}>
          <Recommendations userId={viewer.id} />
        </Suspense>
      </section>

      <section className="mt-20 max-w-3xl">
        <SectionHeading eyebrow="Following" title="Recent activity" />
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <Activity userId={viewer.id} />
        </Suspense>
      </section>
    </Container>
  );
}

async function Recommendations({ userId }: { userId: string }) {
  const { items } = await getRecommendations(userId).catch(() => ({ items: [] as never[] }));
  if (items.length === 0) {
    return (
      <EmptyState title="Rate a few films to unlock recommendations">
        We need at least {MIN_FILMS_FOR_RECS} films in your diary to learn your taste. The more you
        rate, the better they get.
        <span className="mt-4 block">
          <LinkButton href="/discover" size="sm">
            Find films to rate
          </LinkButton>
        </span>
      </EmptyState>
    );
  }
  const [pick, ...rest] = items;
  return (
    <div className="space-y-14">
      {/* Tonight's pick: the single best match, given the room to sell itself. */}
      <Link
        href={`/movies/${pick.movie.tmdbId}`}
        className="group relative isolate flex min-h-[22rem] overflow-hidden rounded-2xl border border-line sm:min-h-[26rem]"
      >
        {pick.movie.backdropPath && (
          <FadeImage
            src={backdropUrl(pick.movie.backdropPath, "w1280")!}
            alt=""
            fill
            priority
            sizes="(min-width: 1280px) 1200px, 100vw"
            className="-z-20 object-cover transition-transform duration-[1.5s] ease-cinema group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_80%,transparent)_40%,transparent_85%),linear-gradient(to_top,color-mix(in_oklab,var(--color-stage)_80%,transparent),transparent_50%)]" />
        <div className="flex max-w-xl flex-col justify-end gap-4 p-6 sm:p-10">
          <p className="eyebrow text-accent">Tonight&rsquo;s pick for you</p>
          <h3 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] leading-[0.98] tracking-[-0.02em] text-balance">
            {pick.movie.title}
          </h3>
          {pick.movie.year && <p className="text-sm text-ink/70">{pick.movie.year}</p>}
          <ul className="space-y-1.5 text-sm text-ink/85">
            {pick.reasons.map((reason, j) => (
              <li key={j} className="flex gap-3">
                <span className="mt-2 h-px w-4 shrink-0 bg-accent" aria-hidden />
                {describeReason(reason)}
              </li>
            ))}
          </ul>
          <span className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-stage transition-transform group-hover:translate-x-0.5">
            See the film <span aria-hidden>→</span>
          </span>
        </div>
      </Link>

      {rest.length > 0 && (
        <MovieGrid>
          {rest.slice(0, 18).map((r, i) => (
            <MovieCard
              key={r.movieId}
              movie={r.movie}
              priority={i < 6}
              footer={
                r.reasons[0] && (
                  <details className="group">
                    <summary className="cursor-pointer list-none text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                      {describeReason(r.reasons[0])}
                      {r.reasons.length > 1 && (
                        <span className="ml-1 text-accent group-open:hidden">
                          +{r.reasons.length - 1}
                        </span>
                      )}
                    </summary>
                    <ul className="mt-1 space-y-1 text-subtle">
                      {r.reasons.slice(1).map((reason, j) => (
                        <li key={j}>{describeReason(reason)}</li>
                      ))}
                    </ul>
                  </details>
                )
              }
            />
          ))}
        </MovieGrid>
      )}
    </div>
  );
}

function RecsSkeleton() {
  return (
    <div>
      <p className="mb-6 text-sm text-muted">Studying your taste…</p>
      <MovieGrid>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton aspect-[2/3] rounded-card" />
        ))}
      </MovieGrid>
    </div>
  );
}

async function Activity({ userId }: { userId: string }) {
  const items = await getFollowingActivity(userId);
  if (items.length === 0) {
    return (
      <EmptyState title="Quiet in here">
        Follow people to see what they&rsquo;re watching.{" "}
        <Link href="/search?type=people" className="text-accent">
          Find people
        </Link>
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => (
        <li key={`${a.user.id}-${a.movie.tmdbId}`} className="flex gap-4 py-5">
          <Link href={`/movies/${a.movie.tmdbId}`} className="w-12 shrink-0">
            <Poster path={a.movie.posterPath} title={a.movie.title} size="w185" sizes="48px" />
          </Link>
          <div className="min-w-0 text-sm">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                href={`/u/${a.user.username}`}
                className="flex items-center gap-2 font-medium hover:text-accent-strong"
              >
                <Avatar
                  name={a.user.displayName}
                  seed={a.user.username}
                  src={a.user.avatarUrl}
                  size="xs"
                />
                {a.user.displayName}
              </Link>
              <span className="text-muted">watched</span>
              <Link
                href={`/movies/${a.movie.tmdbId}`}
                className="font-display text-base hover:text-accent-strong"
              >
                {a.movie.title}
              </Link>
              {a.rating != null && <RatingStars rating={a.rating} size={11} />}
              <span className="text-xs text-subtle">{timeAgo(a.at)}</span>
            </p>
            {a.reviewExcerpt && <p className="mt-2 line-clamp-3 text-muted">{a.reviewExcerpt}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
