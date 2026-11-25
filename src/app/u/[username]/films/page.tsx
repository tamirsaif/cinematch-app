import Link from "next/link";
import { MovieCard, MovieGrid } from "@/components/MovieCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { getDiary } from "@/server/services/profile-view";
import { cn } from "@/lib/cn";
import { tabContext } from "../tab-access";

export default async function FilmsTab({ params, searchParams }: PageProps<"/u/[username]/films">) {
  const { username } = await params;
  const sp = await searchParams;
  const ctx = await tabContext(username, "canViewActivity");
  if (!ctx) return null;
  const rated = sp.rated === "1";
  const cursor = typeof sp.after === "string" ? sp.after : undefined;
  const { entries, nextCursor } = await getDiary(username, ctx.viewer?.id ?? null, cursor, rated);

  const filter = (on: boolean, label: string, href: string) => (
    <Link
      href={href}
      aria-current={on || undefined}
      className={cn(
        "rounded-full border px-3 py-1 text-sm",
        on ? "border-accent text-accent-strong" : "border-line text-muted hover:text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <section>
      <div className="mb-8 flex gap-2">
        {filter(!rated, "All watched", `/u/${username}/films`)}
        {filter(rated, "Rated", `/u/${username}/films?rated=1`)}
      </div>
      {entries.length === 0 ? (
        <EmptyState title="No films logged yet" />
      ) : (
        <MovieGrid>
          {entries.map((e) => (
            <MovieCard
              key={e.movie.tmdbId}
              movie={e.movie}
              rating={e.rating}
              footer={e.reviewed ? "Reviewed" : undefined}
            />
          ))}
        </MovieGrid>
      )}
      {nextCursor && (
        <div className="mt-10 text-center">
          <LinkButton
            variant="secondary"
            href={`/u/${username}/films?${rated ? "rated=1&" : ""}after=${encodeURIComponent(nextCursor)}`}
          >
            Older
          </LinkButton>
        </div>
      )}
    </section>
  );
}
