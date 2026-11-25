import "server-only";
import { db } from "@/server/db";
import { canRespondToRequest, initialFollowStatus, minimalProfileSelect } from "@/server/access";
import { ServiceError } from "./errors";

/**
 * Following and follow requests. See ARCHITECTURE.md §5 "Follow lifecycle".
 * `viewerId` always comes from the session.
 */

export async function follow(viewerId: string, targetId: string) {
  if (viewerId === targetId) throw new ServiceError("You can't follow yourself.");
  const target = await db.profile.findUnique({
    where: { id: targetId },
    select: { isPrivate: true },
  });
  if (!target) throw new ServiceError("That account doesn't exist.", "not_found");
  // Upsert keeps repeat clicks harmless and never downgrades ACCEPTED to PENDING.
  const row = await db.follow.upsert({
    where: { followerId_followingId: { followerId: viewerId, followingId: targetId } },
    create: { followerId: viewerId, followingId: targetId, status: initialFollowStatus(target) },
    update: {},
    select: { status: true },
  });
  return row.status;
}

/** Unfollow, or cancel a pending request. */
export async function unfollow(viewerId: string, targetId: string) {
  await db.follow.deleteMany({ where: { followerId: viewerId, followingId: targetId } });
}

/** The viewer removes someone from their own followers. */
export async function removeFollower(viewerId: string, followerId: string) {
  await db.follow.deleteMany({ where: { followerId, followingId: viewerId } });
}

export async function respondToRequest(viewerId: string, requesterId: string, accept: boolean) {
  const request = await db.follow.findUnique({
    where: { followerId_followingId: { followerId: requesterId, followingId: viewerId } },
    select: { followingId: true, status: true },
  });
  if (!request || !canRespondToRequest(viewerId, request)) {
    throw new ServiceError("That request is no longer pending.", "not_found");
  }
  if (accept) {
    await db.follow.update({
      where: { followerId_followingId: { followerId: requesterId, followingId: viewerId } },
      data: { status: "ACCEPTED" },
    });
  } else {
    // Declining deletes the row: the requester becomes a stranger and may ask again.
    await db.follow.delete({
      where: { followerId_followingId: { followerId: requesterId, followingId: viewerId } },
    });
  }
}

export async function pendingRequests(viewerId: string) {
  const rows = await db.follow.findMany({
    where: { followingId: viewerId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, follower: { select: minimalProfileSelect } },
    take: 100,
  });
  return rows.map((r) => ({ requestedAt: r.createdAt, user: r.follower }));
}

export async function pendingRequestCount(viewerId: string) {
  return db.follow.count({ where: { followingId: viewerId, status: "PENDING" } });
}

/**
 * Change account privacy. Going public accepts every pending request in the same
 * transaction: a public account accepts follows without approval, so leaving them
 * pending would be inconsistent (ARCHITECTURE.md §5).
 */
export async function setPrivacy(viewerId: string, isPrivate: boolean) {
  await db.$transaction(async (tx) => {
    await tx.profile.update({ where: { id: viewerId }, data: { isPrivate } });
    if (!isPrivate) {
      await tx.follow.updateMany({
        where: { followingId: viewerId, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
    }
  });
}
