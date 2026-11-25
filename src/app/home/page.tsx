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
  return (
    <MovieGrid>
      {items.slice(0, 18).map((r, i) => (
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
  );
}

function RecsSkeleton() {
  return (
    <div>
      <p className="mb-6 text-sm text-muted">Studying your taste…</p>
      <MovieGrid>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-[2/3] animate-pulse rounded-card bg-surface" />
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
