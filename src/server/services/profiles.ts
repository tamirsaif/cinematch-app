import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

/** Usernames that would collide with routes or look official. */
const RESERVED = new Set([
  "admin",
  "api",
  "auth",
  "about",
  "home",
  "login",
  "logout",
  "signup",
  "settings",
  "search",
  "discover",
  "movies",
  "people",
  "users",
  "onboarding",
  "cinematch",
  "support",
  "help",
  "u",
]);

export function isReservedUsername(username: string) {
  return RESERVED.has(username);
}

export type CreateProfileResult =
  { ok: true } | { ok: false; reason: "taken" | "reserved" | "exists" };

/** Create the profile row for a freshly signed-up auth user. */
export async function createProfile(input: {
  userId: string;
  username: string;
  displayName: string;
}): Promise<CreateProfileResult> {
  if (isReservedUsername(input.username)) return { ok: false, reason: "reserved" };
  try {
    await db.profile.create({
      data: { id: input.userId, username: input.username, displayName: input.displayName },
    });
    return { ok: true };
  } catch (e) {
    // P2002 = unique constraint violation: either the username or the id already exists.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const exists = await db.profile.findUnique({
        where: { id: input.userId },
        select: { id: true },
      });
      return { ok: false, reason: exists ? "exists" : "taken" };
    }
    throw e;
  }
}

/** Suggest a username from an email or name, e.g. "Ada Lovelace" → "ada_lovelace". */
export function suggestUsername(source: string): string {
  const base = source
    .split("@")[0]
    .normalize("NFKD")
    .replace(/[^\w\s]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
  return base.length >= 3 ? base : `${base}film`.slice(0, 20);
}
