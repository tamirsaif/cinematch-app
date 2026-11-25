import "server-only";
import { db } from "@/server/db";
import { buildTasteProfile } from "@/algorithms/taste";
import { computeCompatibility, type CompatUser } from "@/algorithms/compatibility";
import type { DiaryItem } from "@/algorithms/types";
import { loadProfile } from "./profile-view";
import { loadDiary } from "./taste";
import { ServiceError } from "./errors";

/**
 * Taste compatibility between the viewer and another user.
 *
 * PRIVACY: the access check happens BEFORE any of the target's data is loaded. If the
 * viewer can't fully view the target (private account, not an accepted follower), we
 * throw without computing anything, so nothing can leak through the score.
 */
export async function getCompatibility(viewerId: string, username: string) {
  const loaded = await loadProfile(username, viewerId);
  if (!loaded) throw new ServiceError("No such user.", "not_found");
  if (!loaded.access.canComputeCompatibility)
    throw new ServiceError("Not available for this profile.", "forbidden");

  const [mine, theirs] = await Promise.all([
    toCompatUser(viewerId),
    toCompatUser(loaded.profile.id),
  ]);
  const titles = new Map<number, string>();
  for (const d of [...mine.diary, ...theirs.diary]) titles.set(d.movie.id, d.movie.title);
  return computeCompatibility(mine.user, theirs.user, titles);
}

async function toCompatUser(userId: string): Promise<{ user: CompatUser; diary: DiaryItem[] }> {
  const [diary, favorites] = await Promise.all([
    loadDiary(userId),
    db.favoritePerson.findMany({
      where: { userId },
      select: { person: { select: { tmdbId: true, name: true } } },
    }),
  ]);
  return {
    diary,
    user: {
      profile: buildTasteProfile(diary),
      ratings: new Map(
        diary.flatMap((d) =>
          d.rating === null ? [] : [[d.movie.id, d.rating] as [number, number]],
        ),
      ),
      favoritePeople: favorites.map((f) => ({ id: f.person.tmdbId, name: f.person.name })),
    },
  };
}
