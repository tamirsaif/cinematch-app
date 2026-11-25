import type { PrismaClient } from "@/generated/prisma/client";

/** Deterministic uuids for readable tests: uid(1) → 00000000-0000-4000-8000-000000000001 */
export const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export async function makeUser(
  db: PrismaClient,
  n: number,
  opts: { isPrivate?: boolean; username?: string } = {},
) {
  return db.profile.create({
    data: {
      id: uid(n),
      username: opts.username ?? `user${n}`,
      displayName: `User ${n}`,
      isPrivate: opts.isPrivate ?? false,
    },
  });
}

export async function makeMovie(db: PrismaClient, tmdbId: number, title = `Movie ${tmdbId}`) {
  return db.movie.create({ data: { tmdbId, title } });
}
