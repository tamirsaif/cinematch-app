-- Hand-written migration: things Prisma's schema language can't express.

-- 1. Data integrity checks ---------------------------------------------------
ALTER TABLE "watch_entries"
  ADD CONSTRAINT "watch_entries_rating_range" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 10);

ALTER TABLE "follows"
  ADD CONSTRAINT "follows_no_self_follow" CHECK ("follower_id" <> "following_id");

ALTER TABLE "profiles"
  ADD CONSTRAINT "profiles_username_format" CHECK ("username" ~ '^[a-z0-9_]{3,20}$');

ALTER TABLE "favorite_movies"
  ADD CONSTRAINT "favorite_movies_position_range" CHECK ("position" BETWEEN 0 AND 3);

ALTER TABLE "favorite_people"
  ADD CONSTRAINT "favorite_people_position_range" CHECK ("position" BETWEEN 0 AND 3);

-- 2. Prefix search on usernames ----------------------------------------------
-- text_pattern_ops lets `username LIKE 'abc%'` use an index regardless of collation.
CREATE INDEX "profiles_username_prefix_idx" ON "profiles" ("username" text_pattern_ops);

-- 3. Row Level Security: deny-all defense in depth ---------------------------
-- All data access goes through our server (Prisma connects as the table owner, which
-- bypasses RLS). Enabling RLS with NO policies means Supabase's public REST API, used
-- with the anon key, can read or write nothing, even if that key leaks.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  -- On Supabase these roles exist; on a plain Postgres (tests) they don't.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated';
  END IF;
END $$;

-- Prisma's own bookkeeping table: lock it down too.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
