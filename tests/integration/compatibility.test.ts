import "./setup-db";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "./setup-db";
import { makeUser, uid } from "./fixtures";
import { getCompatibility } from "@/server/services/compatibility";
import * as taste from "@/server/services/taste";

const ME = uid(1);
const PUBLIC_TWIN = uid(2);
const PRIVATE_TWIN = uid(3);

beforeAll(async () => {
  const db = getDb();
  await makeUser(db, 1, { username: "myself" });
  await makeUser(db, 2, { username: "twin" });
  await makeUser(db, 3, { username: "secret", isPrivate: true });
  await db.genre.createMany({
    data: [
      { id: 18, name: "Drama" },
      { id: 35, name: "Comedy" },
    ],
  });
  for (let i = 1; i <= 10; i++) {
    await db.movie.create({
      data: { tmdbId: i, title: `Film ${i}`, genres: { create: { genreId: i % 2 ? 18 : 35 } } },
    });
    for (const user of [ME, PUBLIC_TWIN, PRIVATE_TWIN]) {
      await db.watchEntry.create({ data: { userId: user, movieId: i, rating: i % 2 ? 9 : 3 } });
    }
  }
});

describe("compatibility service", () => {
  it("scores two public users with identical taste highly", async () => {
    const r = await getCompatibility(ME, "twin");
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.score).toBeGreaterThan(0.75);
  });

  it("refuses a private profile without loading its diary", async () => {
    const spy = vi.spyOn(taste, "loadDiary");
    await expect(getCompatibility(ME, "secret")).rejects.toThrow(/Not available/);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("works once the follow is accepted", async () => {
    await getDb().follow.create({
      data: { followerId: ME, followingId: PRIVATE_TWIN, status: "ACCEPTED" },
    });
    expect((await getCompatibility(ME, "secret")).status).toBe("ok");
  });

  it("never compares you with yourself", async () => {
    await expect(getCompatibility(ME, "myself")).rejects.toThrow();
  });
});
