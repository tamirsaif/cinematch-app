import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * One Prisma client per server process. In development Next.js reloads modules on every
 * edit, so we park the client on globalThis to avoid opening a new pool each time.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Not throwing when unset lets `next build` import this module without a database;
  // queries then fail with a connection error, which pages render as an error state.
  const connectionString = process.env.DATABASE_URL;
  // Small pool: on Vercel each function instance gets its own pool, and Supavisor
  // (the pooled DATABASE_URL) does the real multiplexing in front of Postgres.
  const adapter = new PrismaPg({ connectionString, max: 5 });
  return new PrismaClient({ adapter });
}

export const db: PrismaClient = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type { PrismaClient };
