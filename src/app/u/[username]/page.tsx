import Link from "next/link";
import { MovieCard } from "@/components/MovieCard";
import { PersonChip } from "@/components/PersonChip";
import { SectionHeading } from "@/components/ui/Container";
import { getDiary, getFavorites } from "@/server/services/profile-view";
import { tabContext } from "./tab-access";
import { TasteSection } from "./TasteSection";

export default async function ProfileOverview({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const ctx = await tabContext(username);
  if (!ctx) return null;
  const viewerId = ctx.viewer?.id ?? null;
  const isOwner = ctx.access.relationship === "owner";
  const [favorites, recent] = await Promise.all([
    getFavorites(username, viewerId),
    getDiary(username, viewerId),
  ]);
  const hasPeople = favorites.directors.length + favorites.actors.length > 0;

  return (
    <div className="space-y-16">
      <section>
        <SectionHeading
          eyebrow="Favourites"
          title="Four films"
          action={
            isOwner ? (
              <Link href="/settings#favorites" className="text-sm text-muted hover:text-ink">
                Edit
              </Link>
            ) : undefined
          }
        />
        {favorites.movies.length > 0 ? (
          <div className="grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {favorites.movies.map((m, i) => (
              <MovieCard key={m.tmdbId} movie={m} priority={i < 4} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">
            {isOwner
              ? "Pick the four films that define you in Settings."
              : "No favourites chosen yet."}
          </p>
        )}
      </section>

      {hasPeople && (
        <section className="grid gap-10 md:grid-cols-2">
          {favorites.directors.length > 0 && (
            <div>
              <p className="eyebrow mb-5">Favourite directors</p>
              <div className="space-y-4">
                {favorites.directors.map((p) => (
                  <PersonChip key={p.tmdbId} person={p} />
                ))}
              </div>
            </div>
          )}
          {favorites.actors.length > 0 && (
            <div>
              <p className="eyebrow mb-5">Favourite actors</p>
              <div className="space-y-4">
                {favorites.actors.map((p) => (
                  <PersonChip key={p.tmdbId} person={p} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <TasteSection username={username} viewerId={viewerId} />

      <section>
        <SectionHeading
          eyebrow="Diary"
          title="Recently watched"
          action={
            recent.entries.length > 0 ? (
              <Link href={`/u/${username}/films`} className="text-sm text-muted hover:text-ink">
                All films →
              </Link>
            ) : undefined
          }
        />
        {recent.entries.length > 0 ? (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {recent.entries.slice(0, 6).map((e) => (
              <MovieCard key={e.movie.tmdbId} movie={e.movie} rating={e.rating} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Nothing logged yet.</p>
        )}
      </section>
    </div>
  );
}
