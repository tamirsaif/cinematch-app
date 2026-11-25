import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { resolveAccess, type AccessTarget, type ProfileAccess } from "./policy";

export * from "./policy";

/** Load the follow row between viewer and target, then apply the pure policy. */
export async function getProfileAccess(
  viewerId: string | null,
  target: AccessTarget,
): Promise<ProfileAccess> {
  if (!viewerId || viewerId === target.id) return resolveAccess(viewerId, target, null);
  const follow = await db.follow.findUnique({
    where: { followerId_followingId: { followerId: viewerId, followingId: target.id } },
    select: { status: true },
  });
  return resolveAccess(viewerId, target, follow?.status ?? null);
}

/**
 * The same rule as `canViewFull`, expressed as a Prisma filter on Profile, for queries
 * that return many people's content at once (reviews on a movie page, the activity feed).
 * A profile matches when it is public, is the viewer, or the viewer follows it with an
 * ACCEPTED follow. Keep this in sync with resolveAccess: tests/integration covers both.
 */
export function visibleProfileWhere(viewerId: string | null): Prisma.ProfileWhereInput {
  if (!viewerId) return { isPrivate: false };
  return {
    OR: [
      { isPrivate: false },
      { id: viewerId },
      { followers: { some: { followerId: viewerId, status: "ACCEPTED" } } },
    ],
  };
}

/**
 * Fields anyone may see about anyone: the minimal card. Use this `select` whenever a
 * list shows people the viewer may not be allowed to fully view (search, follower lists).
 */
export const minimalProfileSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  isPrivate: true,
} satisfies Prisma.ProfileSelect;

export type MinimalProfile = Prisma.ProfileGetPayload<{ select: typeof minimalProfileSelect }>;
