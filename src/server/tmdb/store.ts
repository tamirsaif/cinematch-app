/**
 * Writing a TMDB movie into our cache tables. Kept free of `server-only` and Next.js
 * imports (it takes the Prisma client as an argument) so the seed script can reuse it.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { mapCredits, mapKeywords, parseDate } from "./mappers";
import type { TmdbMovieDetails } from "./types";

/** Write one TMDB details response into the cache tables, replacing old join rows. */
export async function storeMovieWith(db: PrismaClient, details: TmdbMovieDetails): Promise<void> {
  const credits = mapCredits(details);
  const keywords = mapKeywords(details);
  const movieData = {
    title: details.title,
    originalTitle: details.original_title ?? null,
    releaseDate: parseDate(details.release_date),
    runtime: details.runtime || null,
    overview: details.overview ?? "",
    tagline: details.tagline || null,
    posterPath: details.poster_path,
    backdropPath: details.backdrop_path,
    originalLanguage: details.original_language ?? null,
    tmdbVoteAverage: details.vote_average ?? 0,
    tmdbVoteCount: details.vote_count ?? 0,
    tmdbPopularity: details.popularity ?? 0,
    cachedAt: new Date(),
  };

  await db.$transaction(async (tx) => {
    await tx.movie.upsert({
      where: { tmdbId: details.id },
      create: { tmdbId: details.id, ...movieData },
      update: movieData,
    });
    // Lookup tables: insert anything new, keep what exists.
    await tx.genre.createMany({
      data: details.genres.map((g) => ({ id: g.id, name: g.name })),
      skipDuplicates: true,
    });
    await tx.keyword.createMany({ data: keywords, skipDuplicates: true });
    await tx.person.createMany({
      data: credits.map((c) => ({
        tmdbId: c.personId,
        name: c.name,
        profilePath: c.profilePath,
        department: c.department,
      })),
      skipDuplicates: true,
    });
    // Join tables: replace wholesale so removed credits/genres disappear on refresh.
    await tx.movieGenre.deleteMany({ where: { movieId: details.id } });
    await tx.movieKeyword.deleteMany({ where: { movieId: details.id } });
    await tx.movieCredit.deleteMany({ where: { movieId: details.id } });
    await tx.movieGenre.createMany({
      data: details.genres.map((g) => ({ movieId: details.id, genreId: g.id })),
    });
    await tx.movieKeyword.createMany({
      data: keywords.map((k) => ({ movieId: details.id, keywordId: k.id })),
    });
    await tx.movieCredit.createMany({
      data: credits.map((c) => ({
        movieId: details.id,
        personId: c.personId,
        role: c.role,
        castOrder: c.castOrder,
        character: c.character,
      })),
    });
  });
}
