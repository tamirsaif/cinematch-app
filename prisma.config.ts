import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads .env files on its own. Next.js reads .env.local, so we load
// the same file here for CLI commands (migrate, seed, studio). Missing file is fine
// (e.g. on Vercel, where variables come from the environment).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* file not present */
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // The CLI uses the DIRECT (session) connection; the app uses the pooled DATABASE_URL.
  // `prisma generate` doesn't connect at all, so an empty fallback keeps builds working.
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
