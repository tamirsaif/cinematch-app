import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { requireViewer } from "@/server/auth/session";
import { getSettings } from "@/server/services/settings";
import { AvatarForm } from "./AvatarForm";
import { Favorites } from "./Favorites";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const viewer = await requireViewer("/settings");
  const s = await getSettings(viewer.id);
  const people = (kind: "DIRECTOR" | "ACTOR") =>
    s.favoritePeople
      .filter((p) => p.kind === kind)
      .map((p) => ({
        id: p.person.tmdbId,
        label: p.person.name,
        sub: null,
        image: p.person.profilePath,
      }));

  return (
    <Container className="max-w-3xl py-14">
      <p className="eyebrow mb-3">Settings</p>
      <h1 className="font-display text-display-lg">Your profile</h1>

      <section className="mt-12 space-y-6">
        <h2 className="font-display text-display-sm">Picture</h2>
        <AvatarForm name={s.displayName} seed={s.username} avatarUrl={s.avatarUrl} />
      </section>

      <section className="mt-14 space-y-6">
        <h2 className="font-display text-display-sm">Details and privacy</h2>
        <ProfileForm
          initial={{
            displayName: s.displayName,
            bio: s.bio,
            isPrivate: s.isPrivate,
            watchlistVisibility: s.watchlistVisibility,
          }}
        />
      </section>

      <section id="favorites" className="mt-14 scroll-mt-24 space-y-6">
        <h2 className="font-display text-display-sm">Favourites</h2>
        <p className="text-sm text-muted">
          These shape your profile and count towards taste compatibility.
        </p>
        <Favorites
          movies={s.favoriteMovies.map((f) => ({
            id: f.movie.tmdbId,
            label: f.movie.title,
            sub: f.movie.releaseDate ? String(f.movie.releaseDate.getUTCFullYear()) : null,
            image: f.movie.posterPath,
          }))}
          directors={people("DIRECTOR")}
          actors={people("ACTOR")}
        />
      </section>
    </Container>
  );
}
