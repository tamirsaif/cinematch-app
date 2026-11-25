import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./test-db";

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t?.close());

const USER = "00000000-0000-4000-8000-000000000001";

describe("database schema", () => {
  it("enables row level security on every table", async () => {
    const res = await t.pg.query<{ tablename: string; rowsecurity: boolean }>(
      `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'`,
    );
    expect(res.rows.length).toBeGreaterThan(10);
    expect(res.rows.filter((r) => !r.rowsecurity).map((r) => r.tablename)).toEqual([]);
  });

  it("rejects ratings outside 1..10 and self-follows", async () => {
    await t.db.profile.create({ data: { id: USER, username: "ada", displayName: "Ada" } });
    await t.db.movie.create({ data: { tmdbId: 1, title: "Test" } });
    await expect(
      t.db.watchEntry.create({ data: { userId: USER, movieId: 1, rating: 11 } }),
    ).rejects.toThrow();
    await expect(
      t.db.follow.create({ data: { followerId: USER, followingId: USER, status: "ACCEPTED" } }),
    ).rejects.toThrow();
  });

  it("rejects malformed usernames", async () => {
    await expect(
      t.db.profile.create({
        data: {
          id: "00000000-0000-4000-8000-000000000002",
          username: "Bad Name",
          displayName: "x",
        },
      }),
    ).rejects.toThrow();
  });

  it("requires a watch entry for a review and cascades its deletion", async () => {
    await expect(
      t.db.review.create({ data: { userId: USER, movieId: 1, body: "no entry" } }),
    ).rejects.toThrow();
    await t.db.watchEntry.create({ data: { userId: USER, movieId: 1, rating: 8 } });
    await t.db.review.create({ data: { userId: USER, movieId: 1, body: "Great" } });
    await t.db.watchEntry.delete({ where: { userId_movieId: { userId: USER, movieId: 1 } } });
    expect(await t.db.review.count()).toBe(0);
  });
});
