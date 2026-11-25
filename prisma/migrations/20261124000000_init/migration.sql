-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "WatchlistVisibility" AS ENUM ('PUBLIC', 'FOLLOWERS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "CreditRole" AS ENUM ('DIRECTOR', 'CAST');

-- CreateEnum
CREATE TYPE "PersonKind" AS ENUM ('DIRECTOR', 'ACTOR');

-- CreateEnum
CREATE TYPE "FollowStatus" AS ENUM ('PENDING', 'ACCEPTED');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "bio" TEXT NOT NULL DEFAULT '',
    "avatar_url" TEXT,
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "watchlist_visibility" "WatchlistVisibility" NOT NULL DEFAULT 'PUBLIC',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movies" (
    "tmdb_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "original_title" TEXT,
    "release_date" DATE,
    "runtime" INTEGER,
    "overview" TEXT NOT NULL DEFAULT '',
    "tagline" TEXT,
    "poster_path" TEXT,
    "backdrop_path" TEXT,
    "original_language" TEXT,
    "tmdb_vote_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tmdb_vote_count" INTEGER NOT NULL DEFAULT 0,
    "tmdb_popularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cached_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movies_pkey" PRIMARY KEY ("tmdb_id")
);

-- CreateTable
CREATE TABLE "genres" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_genres" (
    "movie_id" INTEGER NOT NULL,
    "genre_id" INTEGER NOT NULL,

    CONSTRAINT "movie_genres_pkey" PRIMARY KEY ("movie_id","genre_id")
);

-- CreateTable
CREATE TABLE "keywords" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "keywords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_keywords" (
    "movie_id" INTEGER NOT NULL,
    "keyword_id" INTEGER NOT NULL,

    CONSTRAINT "movie_keywords_pkey" PRIMARY KEY ("movie_id","keyword_id")
);

-- CreateTable
CREATE TABLE "people" (
    "tmdb_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "profile_path" TEXT,
    "department" TEXT,

    CONSTRAINT "people_pkey" PRIMARY KEY ("tmdb_id")
);

-- CreateTable
CREATE TABLE "movie_credits" (
    "movie_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "role" "CreditRole" NOT NULL,
    "cast_order" INTEGER,
    "character" TEXT,

    CONSTRAINT "movie_credits_pkey" PRIMARY KEY ("movie_id","person_id","role")
);

-- CreateTable
CREATE TABLE "watch_entries" (
    "user_id" UUID NOT NULL,
    "movie_id" INTEGER NOT NULL,
    "rating" SMALLINT,
    "watched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "watch_entries_pkey" PRIMARY KEY ("user_id","movie_id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "movie_id" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watchlist_items" (
    "user_id" UUID NOT NULL,
    "movie_id" INTEGER NOT NULL,
    "added_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watchlist_items_pkey" PRIMARY KEY ("user_id","movie_id")
);

-- CreateTable
CREATE TABLE "favorite_movies" (
    "user_id" UUID NOT NULL,
    "movie_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "favorite_movies_pkey" PRIMARY KEY ("user_id","position")
);

-- CreateTable
CREATE TABLE "favorite_people" (
    "user_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "kind" "PersonKind" NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "favorite_people_pkey" PRIMARY KEY ("user_id","kind","position")
);

-- CreateTable
CREATE TABLE "follows" (
    "follower_id" UUID NOT NULL,
    "following_id" UUID NOT NULL,
    "status" "FollowStatus" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follows_pkey" PRIMARY KEY ("follower_id","following_id")
);

-- CreateTable
CREATE TABLE "recommendation_snapshots" (
    "user_id" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "computed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendation_snapshots_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_username_key" ON "profiles"("username");

-- CreateIndex
CREATE INDEX "movies_release_date_idx" ON "movies"("release_date");

-- CreateIndex
CREATE INDEX "movie_genres_genre_id_idx" ON "movie_genres"("genre_id");

-- CreateIndex
CREATE INDEX "movie_keywords_keyword_id_idx" ON "movie_keywords"("keyword_id");

-- CreateIndex
CREATE INDEX "movie_credits_person_id_idx" ON "movie_credits"("person_id");

-- CreateIndex
CREATE INDEX "watch_entries_user_id_watched_at_idx" ON "watch_entries"("user_id", "watched_at" DESC);

-- CreateIndex
CREATE INDEX "watch_entries_movie_id_idx" ON "watch_entries"("movie_id");

-- CreateIndex
CREATE INDEX "reviews_movie_id_created_at_idx" ON "reviews"("movie_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "reviews_user_id_created_at_idx" ON "reviews"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "reviews_user_id_movie_id_key" ON "reviews"("user_id", "movie_id");

-- CreateIndex
CREATE INDEX "watchlist_items_user_id_added_at_idx" ON "watchlist_items"("user_id", "added_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "favorite_movies_user_id_movie_id_key" ON "favorite_movies"("user_id", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorite_people_user_id_kind_person_id_key" ON "favorite_people"("user_id", "kind", "person_id");

-- CreateIndex
CREATE INDEX "follows_following_id_status_idx" ON "follows"("following_id", "status");

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_keywords" ADD CONSTRAINT "movie_keywords_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_keywords" ADD CONSTRAINT "movie_keywords_keyword_id_fkey" FOREIGN KEY ("keyword_id") REFERENCES "keywords"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_credits" ADD CONSTRAINT "movie_credits_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_credits" ADD CONSTRAINT "movie_credits_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("tmdb_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_entries" ADD CONSTRAINT "watch_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_entries" ADD CONSTRAINT "watch_entries_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_movie_id_fkey" FOREIGN KEY ("user_id", "movie_id") REFERENCES "watch_entries"("user_id", "movie_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_movies" ADD CONSTRAINT "favorite_movies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_movies" ADD CONSTRAINT "favorite_movies_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_people" ADD CONSTRAINT "favorite_people_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_people" ADD CONSTRAINT "favorite_people_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("tmdb_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_snapshots" ADD CONSTRAINT "recommendation_snapshots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

