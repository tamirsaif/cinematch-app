/**
 * CineMatch privacy policy: the single source of truth for who may see what.
 *
 * This file is PURE (no database calls) so every rule is unit-tested in
 * tests/unit/access-policy.test.ts. `server/access/index.ts` loads the facts (who the
 * viewer is, the follow row) and calls these functions. Every service that returns
 * another user's data goes through here. The UI hides things too, but that's cosmetic.
 *
 * Rules (docs/ARCHITECTURE.md section 5):
 * - The owner sees everything.
 * - A public profile is fully visible to everyone, signed in or not.
 * - A private profile is fully visible only to followers whose status is ACCEPTED.
 *   Everyone else (signed out, strangers, pending requesters, declined requesters, whose
 *   rows were deleted) sees the MINIMAL CARD only: username, display name, avatar,
 *   follower/following counts.
 * - Watchlist visibility can only narrow access further (PUBLIC < FOLLOWERS < PRIVATE).
 * - Compatibility is computed only when the viewer is signed in, isn't the target, and
 *   can fully view the target. Otherwise the target's data is never even loaded.
 */

export type FollowStatus = "PENDING" | "ACCEPTED";
export type WatchlistVisibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";

export type AccessTarget = {
  id: string;
  isPrivate: boolean;
  watchlistVisibility: WatchlistVisibility;
};

/** What the viewer can do on the follow button. */
export type FollowAction =
  | "none" // signed out (the UI shows "sign in to follow") or viewing yourself
  | "follow" // public target, not following
  | "request" // private target, no request yet
  | "requested" // request pending: can cancel
  | "following"; // accepted: can unfollow

export type Relationship = "owner" | "follower" | "pending" | "stranger" | "anonymous";

export type ProfileAccess = {
  relationship: Relationship;
  /** Bio, favourites, taste profile, stats, diary, ratings, reviews. */
  canViewFull: boolean;
  canViewActivity: boolean;
  canViewWatchlist: boolean;
  /** Lists of who follows them / whom they follow. */
  canViewFollowLists: boolean;
  canComputeCompatibility: boolean;
  followAction: FollowAction;
};

export function relationshipOf(
  viewerId: string | null,
  targetId: string,
  followStatus: FollowStatus | null,
): Relationship {
  if (!viewerId) return "anonymous";
  if (viewerId === targetId) return "owner";
  if (followStatus === "ACCEPTED") return "follower";
  if (followStatus === "PENDING") return "pending";
  return "stranger";
}

export function resolveAccess(
  viewerId: string | null,
  target: AccessTarget,
  followStatus: FollowStatus | null,
): ProfileAccess {
  const relationship = relationshipOf(viewerId, target.id, followStatus);
  const isOwner = relationship === "owner";
  const isFollower = relationship === "follower";

  // The key rule. A pending request grants NOTHING until it is accepted.
  const canViewFull = isOwner || isFollower || !target.isPrivate;

  const canViewWatchlist =
    isOwner ||
    (canViewFull &&
      (target.watchlistVisibility === "PUBLIC" ||
        (target.watchlistVisibility === "FOLLOWERS" && isFollower)));

  return {
    relationship,
    canViewFull,
    canViewActivity: canViewFull,
    canViewWatchlist,
    canViewFollowLists: canViewFull,
    canComputeCompatibility: canViewFull && !isOwner && relationship !== "anonymous",
    followAction: followActionFor(relationship, target.isPrivate),
  };
}

function followActionFor(relationship: Relationship, isPrivate: boolean): FollowAction {
  switch (relationship) {
    case "anonymous":
    case "owner":
      return "none";
    case "follower":
      return "following";
    case "pending":
      return "requested";
    case "stranger":
      return isPrivate ? "request" : "follow";
  }
}

/**
 * The status a NEW follow row gets. Public accounts accept follows without approval;
 * private accounts get a request the owner must accept.
 */
export function initialFollowStatus(target: { isPrivate: boolean }): FollowStatus {
  return target.isPrivate ? "PENDING" : "ACCEPTED";
}

/**
 * Only the person being followed may accept or decline a request, and only while it
 * is pending.
 */
export function canRespondToRequest(
  viewerId: string,
  request: { followingId: string; status: FollowStatus },
) {
  return request.followingId === viewerId && request.status === "PENDING";
}
