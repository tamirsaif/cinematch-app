import "./setup-db";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "./setup-db";
import { makeMovie, makeUser, uid } from "./fixtures";
import * as follows from "@/server/services/follows";
import * as view from "@/server/services/profile-view";

const ALICE = uid(1); // public
const BOB = uid(2); // private
const CARA = uid(3);
const DAN = uid(4);

beforeAll(async () => {
  const db = getDb();
  await makeUser(db, 1, { username: "alice" });
  await makeUser(db, 2, { username: "bob", isPrivate: true });
  await makeUser(db, 3, { username: "cara" });
  await makeUser(db, 4, { username: "dan" });
  await makeMovie(db, 1);
  await db.watchEntry.create({ data: { userId: BOB, movieId: 1, rating: 9 } });
});

describe("follow lifecycle", () => {
  it("following a public account is accepted immediately", async () => {
    expect(await follow(CARA, ALICE)).toBe("ACCEPTED");
  });

  it("following a private account creates a pending request that grants nothing", async () => {
    expect(await follow(CARA, BOB)).toBe("PENDING");
    await expect(view.getDiary("bob", CARA)).rejects.toThrow(/private/);
    await expect(view.getFollowList("bob", CARA, "followers")).rejects.toThrow(/private/);
  });

  it("only the target can accept; accepting grants access", async () => {
    await expect(follows.respondToRequest(CARA, CARA, true)).rejects.toThrow();
    await follows.respondToRequest(BOB, CARA, true);
    const diary = await view.getDiary("bob", CARA);
    expect(diary.entries).toHaveLength(1);
  });

  it("declining deletes the request so the requester can ask again", async () => {
    await follow(DAN, BOB);
    await follows.respondToRequest(BOB, DAN, false);
    expect(
      await getDb().follow.findUnique({
        where: { followerId_followingId: { followerId: DAN, followingId: BOB } },
      }),
    ).toBeNull();
    expect(await follow(DAN, BOB)).toBe("PENDING");
  });

  it("going public accepts all pending requests", async () => {
    await follows.setPrivacy(BOB, false);
    const row = await getDb().follow.findUnique({
      where: { followerId_followingId: { followerId: DAN, followingId: BOB } },
    });
    expect(row?.status).toBe("ACCEPTED");
    await follows.setPrivacy(BOB, true);
  });

  it("going private keeps existing followers", async () => {
    expect((await view.getDiary("bob", DAN)).entries).toHaveLength(1);
  });

  it("refuses self-follows and unknown targets", async () => {
    await expect(follow(ALICE, ALICE)).rejects.toThrow();
    await expect(follow(ALICE, uid(99))).rejects.toThrow(/doesn't exist/);
  });

  it("removing a follower revokes access", async () => {
    await follows.removeFollower(BOB, DAN);
    await expect(view.getDiary("bob", DAN)).rejects.toThrow(/private/);
  });
});

function follow(a: string, b: string) {
  return follows.follow(a, b);
}
