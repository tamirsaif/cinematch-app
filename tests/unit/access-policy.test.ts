import { describe, expect, it } from "vitest";
import {
  canRespondToRequest,
  initialFollowStatus,
  resolveAccess,
  type AccessTarget,
  type FollowStatus,
} from "@/server/access/policy";

const OWNER = "owner";
const VIEWER = "viewer";

const publicTarget: AccessTarget = { id: OWNER, isPrivate: false, watchlistVisibility: "PUBLIC" };
const privateTarget: AccessTarget = { id: OWNER, isPrivate: true, watchlistVisibility: "PUBLIC" };

/** The six viewer situations the brief asks us to cover. */
const viewers: Record<string, { viewerId: string | null; follow: FollowStatus | null }> = {
  anonymous: { viewerId: null, follow: null },
  stranger: { viewerId: VIEWER, follow: null },
  pending: { viewerId: VIEWER, follow: "PENDING" },
  follower: { viewerId: VIEWER, follow: "ACCEPTED" },
  owner: { viewerId: OWNER, follow: null },
  // A declined request is deleted, so a declined requester looks exactly like a stranger.
  declined: { viewerId: VIEWER, follow: null },
};

describe("access policy: private profile", () => {
  const expectations = {
    anonymous: { full: false, compat: false, action: "none" },
    stranger: { full: false, compat: false, action: "request" },
    pending: { full: false, compat: false, action: "requested" },
    follower: { full: true, compat: true, action: "following" },
    owner: { full: true, compat: false, action: "none" },
    declined: { full: false, compat: false, action: "request" },
  } as const;

  for (const [name, v] of Object.entries(viewers)) {
    it(`${name}`, () => {
      const a = resolveAccess(v.viewerId, privateTarget, v.follow);
      const e = expectations[name as keyof typeof expectations];
      expect(a.canViewFull).toBe(e.full);
      expect(a.canViewActivity).toBe(e.full);
      expect(a.canViewFollowLists).toBe(e.full);
      expect(a.canViewWatchlist).toBe(e.full);
      expect(a.canComputeCompatibility).toBe(e.compat);
      expect(a.followAction).toBe(e.action);
    });
  }
});

describe("access policy: public profile", () => {
  it("is fully visible to everyone", () => {
    for (const v of Object.values(viewers)) {
      expect(resolveAccess(v.viewerId, publicTarget, v.follow).canViewFull).toBe(true);
    }
  });
  it("offers follow (not request) to strangers", () => {
    expect(resolveAccess(VIEWER, publicTarget, null).followAction).toBe("follow");
  });
  it("never computes compatibility for signed-out viewers or yourself", () => {
    expect(resolveAccess(null, publicTarget, null).canComputeCompatibility).toBe(false);
    expect(resolveAccess(OWNER, publicTarget, null).canComputeCompatibility).toBe(false);
    expect(resolveAccess(VIEWER, publicTarget, null).canComputeCompatibility).toBe(true);
  });
});

describe("access policy: watchlist visibility", () => {
  const withWatchlist = (
    isPrivate: boolean,
    watchlistVisibility: AccessTarget["watchlistVisibility"],
  ) => ({
    id: OWNER,
    isPrivate,
    watchlistVisibility,
  });

  it("FOLLOWERS hides the watchlist from strangers on a public profile", () => {
    const t = withWatchlist(false, "FOLLOWERS");
    expect(resolveAccess(VIEWER, t, null).canViewWatchlist).toBe(false);
    expect(resolveAccess(null, t, null).canViewWatchlist).toBe(false);
    expect(resolveAccess(VIEWER, t, "PENDING").canViewWatchlist).toBe(false);
    expect(resolveAccess(VIEWER, t, "ACCEPTED").canViewWatchlist).toBe(true);
  });

  it("PRIVATE hides it from everyone but the owner", () => {
    const t = withWatchlist(false, "PRIVATE");
    expect(resolveAccess(VIEWER, t, "ACCEPTED").canViewWatchlist).toBe(false);
    expect(resolveAccess(OWNER, t, null).canViewWatchlist).toBe(true);
  });

  it("can never widen access: a private account's PUBLIC watchlist is still hidden", () => {
    const t = withWatchlist(true, "PUBLIC");
    expect(resolveAccess(VIEWER, t, null).canViewWatchlist).toBe(false);
  });
});

describe("follow rules", () => {
  it("auto-accepts follows of public accounts", () => {
    expect(initialFollowStatus({ isPrivate: false })).toBe("ACCEPTED");
    expect(initialFollowStatus({ isPrivate: true })).toBe("PENDING");
  });
  it("only the requested user can respond, and only to pending requests", () => {
    expect(canRespondToRequest(OWNER, { followingId: OWNER, status: "PENDING" })).toBe(true);
    expect(canRespondToRequest(VIEWER, { followingId: OWNER, status: "PENDING" })).toBe(false);
    expect(canRespondToRequest(OWNER, { followingId: OWNER, status: "ACCEPTED" })).toBe(false);
  });
});
