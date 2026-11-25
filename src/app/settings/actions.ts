"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withViewer } from "@/server/actions";
import * as settings from "@/server/services/settings";
import { searchMovies, searchPeople } from "@/server/tmdb/lists";
import { fail, invalid, ok, type ActionResult } from "@/lib/action-result";
import { checkbox, profileSettingsSchema, tmdbIdSchema } from "@/lib/validation";

function refreshProfile(username: string) {
  revalidatePath(`/u/${username}`, "layout");
  revalidatePath("/settings");
}

export async function updateProfileAction(
  _: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = profileSettingsSchema.safeParse({
    displayName: formData.get("displayName"),
    bio: formData.get("bio") ?? "",
    isPrivate: checkbox.parse(formData.get("isPrivate")),
    watchlistVisibility: formData.get("watchlistVisibility"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const res = await withViewer(async (v) => {
    await settings.updateProfile(v.id, parsed.data);
    refreshProfile(v.username);
    return undefined;
  });
  return res.ok ? ok(undefined, "Saved.") : res;
}

export async function uploadAvatarAction(
  _: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const file = formData.get("avatar");
  if (!(file instanceof File)) return fail("Choose an image first.");
  const res = await withViewer(async (v) => {
    await settings.uploadAvatar(v.id, file);
    refreshProfile(v.username);
    return undefined;
  });
  return res.ok ? ok(undefined, "Picture updated.") : res;
}

export async function removeAvatarAction(): Promise<ActionResult> {
  return withViewer(async (v) => {
    await settings.removeAvatar(v.id);
    refreshProfile(v.username);
    return undefined;
  });
}

const idList = z.array(tmdbIdSchema).max(settings.MAX_FAVORITES);

export async function saveFavoriteMoviesAction(ids: number[]): Promise<ActionResult> {
  const parsed = idList.safeParse(ids);
  if (!parsed.success) return fail("Invalid selection.");
  return withViewer(async (v) => {
    await settings.setFavoriteMovies(v.id, parsed.data);
    refreshProfile(v.username);
    return undefined;
  });
}

export async function saveFavoritePeopleAction(
  kind: "DIRECTOR" | "ACTOR",
  ids: number[],
): Promise<ActionResult> {
  const parsed = z
    .object({ kind: z.enum(["DIRECTOR", "ACTOR"]), ids: idList })
    .safeParse({ kind, ids });
  if (!parsed.success) return fail("Invalid selection.");
  return withViewer(async (v) => {
    await settings.setFavoritePeople(v.id, parsed.data.kind, parsed.data.ids);
    refreshProfile(v.username);
    return undefined;
  });
}

export type PickerItem = { id: number; label: string; sub: string | null; image: string | null };

/** Search helpers for the favourites pickers. Signed-in users only (TMDB quota). */
export async function pickerSearchAction(
  kind: "movie" | "person",
  query: string,
): Promise<ActionResult<PickerItem[]>> {
  const q = z.string().trim().min(2).max(100).safeParse(query);
  if (!q.success) return ok([]);
  return withViewer(async () => {
    if (kind === "movie") {
      const page = await searchMovies(q.data);
      return page.results
        .slice(0, 8)
        .map((m) => ({ id: m.tmdbId, label: m.title, sub: m.year, image: m.posterPath }));
    }
    const people = await searchPeople(q.data);
    return people
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        label: p.name,
        sub: p.known_for_department ?? null,
        image: p.profile_path,
      }));
  });
}
