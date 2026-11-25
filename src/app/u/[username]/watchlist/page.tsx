import { MovieCard, MovieGrid } from "@/components/MovieCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { getWatchlist } from "@/server/services/profile-view";
import { tabContext } from "../tab-access";

export default async function WatchlistTab({
  params,
  searchParams,
}: PageProps<"/u/[username]/watchlist">) {
  const { username } = await params;
  const sp = await searchParams;
  const ctx = await tabContext(username, "canViewWatchlist");
  if (!ctx) {
    return (
      <EmptyState title="This watchlist is hidden">Its owner has chosen who can see it.</EmptyState>
    );
  }
  const { items, nextCursor } = await getWatchlist(
    username,
    ctx.viewer?.id ?? null,
    typeof sp.after === "string" ? sp.after : undefined,
  );
  return (
    <section>
      {items.length === 0 ? (
        <EmptyState title="The watchlist is empty" />
      ) : (
        <MovieGrid>
          {items.map((m) => (
            <MovieCard key={m.tmdbId} movie={m} />
          ))}
        </MovieGrid>
      )}
      {nextCursor && (
        <div className="mt-10 text-center">
          <LinkButton
            variant="secondary"
            href={`/u/${username}/watchlist?after=${encodeURIComponent(nextCursor)}`}
          >
            More
          </LinkButton>
        </div>
      )}
    </section>
  );
}
