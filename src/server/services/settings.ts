import "server-only";
import { db } from "@/server/db";
import { createSupabaseAdminClient } from "@/server/supabase/server";
import { ensureMoviesCached } from "@/server/tmdb/cache";
import { getPerson } from "@/server/tmdb/lists";
import { AVATAR_MAX_BYTES } from "@/lib/validation";
import { ServiceError } from "./errors";
import { setPrivacy } from "./follows";

/** The viewer's own settings. All functions act on the session user only. */

export async function getSettings(userId: string) {
  const profile = await db.profile.findUniqueOrThrow({
    where: { id: userId },
    select: {
      username: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      isPrivate: true,
      watchlistVisibility: true,
      favoriteMovies: {
        orderBy: { position: "asc" },
        select: {
          movie: { select: { tmdbId: true, title: true, releaseDate: true, posterPath: true } },
        },
      },
      favoritePeople: {
        orderBy: { position: "asc" },
        select: { kind: true, person: { select: { tmdbId: true, name: true, profilePath: true } } },
      },
    },
  });
  return profile;
}

export async function updateProfile(
  userId: string,
  input: {
    displayName: string;
    bio: string;
    isPrivate: boolean;
    watchlistVisibility: "PUBLIC" | "FOLLOWERS" | "PRIVATE";
  },
) {
  const current = await db.profile.findUniqueOrThrow({
    where: { id: userId },
    select: { isPrivate: true },
  });
  await db.profile.update({
    where: { id: userId },
    data: {
      displayName: input.displayName,
      bio: input.bio,
      watchlistVisibility: input.watchlistVisibility,
    },
  });
  // Privacy changes go through the follow service: going public accepts pending requests.
  if (current.isPrivate !== input.isPrivate) await setPrivacy(userId, input.isPrivate);
}

// ─── Avatars ────────────────────────────────────────────────────────────────

const BUCKET = "avatars";

/**
 * Detect the real image type from the file's first bytes. The browser-provided MIME
 * type and file name are trivially spoofed, so we don't trust them.
 */
export function sniffImageType(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

async function ensureBucket() {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (!data) {
    await supabase.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: AVATAR_MAX_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
  }
  return supabase;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (file.size === 0) throw new ServiceError("Choose an image first.");
  if (file.size > AVATAR_MAX_BYTES) throw new ServiceError("Images must be 2 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) throw new ServiceError("Use a JPEG, PNG or WebP image.");

  const supabase = await ensureBucket();
  // A new path per upload busts CDN caches; the old file is deleted afterwards.
  const path = `${userId}/${Date.now()}.${type === "jpeg" ? "jpg" : type}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    contentType: `image/${type}`,
    upsert: false,
  });
  if (error) throw new ServiceError("Upload failed. Please try again.", "unavailable");

  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const previous = await db.profile.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarUrl: true },
  });
  await db.profile.update({ where: { id: userId }, data: { avatarUrl: url } });
  await deleteStoredAvatar(previous.avatarUrl);
  return url;
}

export async function removeAvatar(userId: string) {
  const previous = await db.profile.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarUrl: true },
  });
  await db.profile.update({ where: { id: userId }, data: { avatarUrl: null } });
  await deleteStoredAvatar(previous.avatarUrl);
}

async function deleteStoredAvatar(url: string | null) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  if (!url?.includes(marker)) return;
  const path = url.split(marker)[1];
  await createSupabaseAdminClient()
    .storage.from(BUCKET)
    .remove([path])
    .catch(() => undefined);
}

// ─── Favourites ─────────────────────────────────────────────────────────────

export const MAX_FAVORITES = 4;

/** Replace the favourite films with this ordered list (up to 4). */
export async function setFavoriteMovies(userId: string, movieIds: number[]) {
  const ids = [...new Set(movieIds)].slice(0, MAX_FAVORITES);
  const cached = await ensureMoviesCached(ids);
  const valid = ids.filter((id) => cached.has(id));
  await db.$transaction([
    db.favoriteMovie.deleteMany({ where: { userId } }),
    db.favoriteMovie.createMany({
      data: valid.map((movieId, position) => ({ userId, movieId, position })),
    }),
  ]);
}

/** Replace favourite directors or actors with this ordered list (up to 4 each). */
export async function setFavoritePeople(
  userId: string,
  kind: "DIRECTOR" | "ACTOR",
  personIds: number[],
) {
  const ids = [...new Set(personIds)].slice(0, MAX_FAVORITES);
  // Make sure each person exists in our table (they may never have appeared in a cached credit).
  const existing = new Set(
    (await db.person.findMany({ where: { tmdbId: { in: ids } }, select: { tmdbId: true } })).map(
      (p) => p.tmdbId,
    ),
  );
  for (const id of ids.filter((i) => !existing.has(i))) {
    const p = await getPerson(id);
    if (p) {
      await db.person.upsert({
        where: { tmdbId: p.id },
        create: {
          tmdbId: p.id,
          name: p.name,
          profilePath: p.profile_path,
          department: p.known_for_department ?? null,
        },
        update: {},
      });
      existing.add(id);
    }
  }
  const valid = ids.filter((id) => existing.has(id));
  await db.$transaction([
    db.favoritePerson.deleteMany({ where: { userId, kind } }),
    db.favoritePerson.createMany({
      data: valid.map((personId, position) => ({ userId, personId, kind, position })),
    }),
  ]);
}
