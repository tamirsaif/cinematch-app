/**
 * Shared setup: create a PGlite database and point the app's `@/server/db` at it.
 * Import this FIRST in an integration test file.
 */
import { afterAll, beforeAll, vi } from "vitest";
import { createTestDb } from "./test-db";

export const testDb: { current: Awaited<ReturnType<typeof createTestDb>> | null } = {
  current: null,
};

vi.mock("@/server/db", () => ({
  get db() {
    if (!testDb.current) throw new Error("test db not ready");
    return testDb.current.db;
  },
}));

// TMDB must never be called from tests: movies are inserted as fixtures.
vi.mock("@/server/tmdb/client", () => ({
  tmdbGet: () => Promise.reject(new Error("TMDB disabled in tests")),
  mapSettled: async <T, R>(items: T[], fn: (i: T) => Promise<R>) => {
    const out = await Promise.allSettled(items.map(fn));
    return out.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  },
  TmdbError: class extends Error {},
}));

beforeAll(async () => {
  testDb.current = await createTestDb();
});
afterAll(async () => {
  await testDb.current?.close();
});

export function getDb() {
  if (!testDb.current) throw new Error("test db not ready");
  return testDb.current.db;
}
