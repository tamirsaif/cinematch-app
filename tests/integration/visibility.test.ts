import "./setup-db";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "./setup-db";
import { makeMovie, makeUser, uid } from "./fixtures";
import { getVisibleReviews, getCommunityStats } from "@/server/services/movies";
import { searchUsers } from "@/server/services/users";
import { getProfileAccess } from "@/server/access";

/**
 * The private-account leak checklist, against a real database:
 * PUB is public, PRIV is private. Viewers: anonymous, stranger, pending requester,
 * accepted follower, owner.
 */
const PUB = uid(1);
const PRIV = uid(2);
const STRANGER = uid(3);
const PENDING = uid(4);
const FOLLOWER = uid(5);

beforeAll(async () => {
  const db = getDb();
  await makeUser(db, 1, { username: "pub_person" });
  await makeUser(db, 2, { username: "priv_person", isPrivate: true });
  await makeUser(db, 3);
  await makeUser(db, 4);
  await makeUser(db, 5);
  await makeMovie(db, 100);
  await db.follow.createMany({
    data: [
      { followerId: PENDING, followingId: PRIV, status: "PENDING" },
      { followerId: FOLLOWER, followingId: PRIV, status: "ACCEPTED" },
    ],
  });
  for (const [userId, rating] of [
    [PUB, 8],
    [PRIV, 2],
    [STRANGER, 6],
  ] as const) {
    await db.watchEntry.create({ data: { userId, movieId: 100, rating } });
  }
  await db.review.create({ data: { userId: PUB, movieId: 100, body: "public review" } });
  await db.review.create({ data: { userId: PRIV, movieId: 100, body: "private review" } });
});

async function authorsSeenBy(viewer: string | null) {
  const page = await getVisibleReviews(100, viewer);
  return page.reviews.map((r) => r.author.username).sort();
}

describe("reviews on a movie page", () => {
  it("hide a private author's review from everyone not allowed in", async () => {
    expect(await authorsSeenBy(null)).toEqual(["pub_person"]);
    expect(await authorsSeenBy(STRANGER)).toEqual(["pub_person"]);
    expect(await authorsSeenBy(PENDING)).toEqual(["pub_person"]);
  });
  it("show it to accepted followers and the owner", async () => {
    expect(await authorsSeenBy(FOLLOWER)).toEqual(["priv_person", "pub_person"]);
    expect(await authorsSeenBy(PRIV)).toEqual(["priv_person", "pub_person"]);
  });
});

describe("policy filter agrees with the pure policy", () => {
  it("for every viewer", async () => {
    const db = getDb();
    const priv = await db.profile.findUniqueOrThrow({ where: { id: PRIV } });
    for (const viewer of [null, STRANGER, PENDING, FOLLOWER, PRIV]) {
      const access = await getProfileAccess(viewer, priv);
      const page = await getVisibleReviews(100, viewer);
      expect(page.reviews.some((r) => r.author.username === "priv_person")).toBe(
        access.canViewFull,
      );
    }
  });
});

describe("community average", () => {
  it("includes every rating but only appears from 3 ratings", async () => {
    const stats = await getCommunityStats(100);
    expect(stats.ratingCount).toBe(3);
    expect(stats.average).toBeCloseTo((8 + 2 + 6) / 3);
  });
});

describe("user search", () => {
  it("finds private accounts but returns only minimal-card fields", async () => {
    const [hit] = await searchUsers("priv");
    expect(hit.username).toBe("priv_person");
    expect(Object.keys(hit).sort()).toEqual([
      "avatarUrl",
      "displayName",
      "id",
      "isPrivate",
      "username",
    ]);
  });
  it("matches underscores in usernames", async () => {
    expect((await searchUsers("pub_")).map((u) => u.username)).toEqual(["pub_person"]);
    expect((await searchUsers("pub_p")).map((u) => u.username)).toEqual(["pub_person"]);
  });
  it("treats LIKE wildcards literally", async () => {
    expect(await searchUsers("%%")).toEqual([]);
  });
});

describe("profile banner", () => {
  it("comes from the favourite film, and is hidden on private profiles you can't see", async () => {
    const { getProfileBanner } = await import("@/server/services/profile-view");
    const db = getDb();
    await db.movie.update({ where: { tmdbId: 100 }, data: { backdropPath: "/b.jpg" } });
    await db.favoriteMovie.create({ data: { userId: PRIV, movieId: 100, position: 0 } });
    expect(await getProfileBanner("priv_person", STRANGER)).toBeNull();
    expect(await getProfileBanner("priv_person", PENDING)).toBeNull();
    expect(await getProfileBanner("priv_person", null)).toBeNull();
    expect(await getProfileBanner("priv_person", FOLLOWER)).toBe("/b.jpg");
  });
});
