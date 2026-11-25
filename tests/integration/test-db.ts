/**
 * Integration-test database: an in-process Postgres (PGlite, Postgres compiled to WASM)
 * driven by Prisma through a PGlite driver adapter. Each test file gets a fresh database
 * with all migrations applied, so tests exercise the real schema, constraints and
 * indexes without needing Docker or a Supabase project.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { PrismaClient } from "@/generated/prisma/client";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../prisma/migrations");

export async function createTestDb() {
  const pg = await PGlite.create();
  // Prisma's bookkeeping table is referenced by our RLS migration.
  await pg.exec(`CREATE TABLE "_prisma_migrations" (id text primary key)`);
  for (const dir of readdirSync(MIGRATIONS)
    .filter((d) => /^\d+_/.test(d))
    .sort()) {
    await pg.exec(readFileSync(path.join(MIGRATIONS, dir, "migration.sql"), "utf8"));
  }

  const db = new PrismaClient({ adapter: new PrismaPGlite(pg) });

  return {
    db,
    pg,
    async close() {
      await db.$disconnect();
      await pg.close();
    },
  };
}
