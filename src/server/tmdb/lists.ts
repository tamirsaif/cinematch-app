import "server-only";
import { tmdbGet } from "./client";
import { isListable, mapSummary, type MovieSummary } from "./mappers";
import type { TmdbGenreList, TmdbMovieSummary, TmdbPaged, TmdbPersonSummary } from "./types";

/**
 * TMDB list endpoints. These are NOT stored in our database; Next's fetch cache keeps
 * them for a while (the last argument to tmdbGet, in seconds).
 */
const HOUR = 3600;

export type MoviePage = {
  results: MovieSummary[];
  page: number;
  totalPages: number;
  totalResults: number;
};

function toPage(data: TmdbPaged<TmdbMovieSummary>): MoviePage {
  return {
    results: data.results.filter(isListable).map(mapSummary),
    page: data.page,
    // TMDB never serves past page 500.
    totalPages: Math.min(data.total_pages, 500),
    totalResults: data.total_results,
  };
}

export async function searchMovies(query: string, page = 1, year?: number): Promise<MoviePage> {
  const data = await tmdbGet<TmdbPaged<TmdbMovieSummary>>(
    "/search/movie",
    { query, page, include_adult: false, primary_release_year: year },
    10 * 60,
  );
  return toPage(data);
}

export async function trendingMovies(window: "day" | "week" = "week"): Promise<MovieSummary[]> {
  const data = await tmdbGet<TmdbPaged<TmdbMovieSummary>>(`/trending/movie/${window}`, {}, HOUR);
  return toPage(data).results;
}

export type DiscoverSort =
  "popularity.desc" | "vote_average.desc" | "primary_release_date.desc" | "revenue.desc";

export type DiscoverFilters = {
  genres?: number[];
  yearFrom?: number;
  yearTo?: number;
  sort?: DiscoverSort;
  minRating?: number;
  language?: string;
  page?: number;
};

export async function discoverMovies(f: DiscoverFilters): Promise<MoviePage> {
  const sort = f.sort ?? "popularity.desc";
  const data = await tmdbGet<TmdbPaged<TmdbMovieSummary>>(
    "/discover/movie",
    {
      include_adult: false,
      sort_by: sort,
      with_genres: f.genres?.length ? f.genres.join(",") : undefined,
      "primary_release_date.gte": f.yearFrom ? `${f.yearFrom}-01-01` : undefined,
      "primary_release_date.lte": f.yearTo ? `${f.yearTo}-12-31` : undefined,
      "vote_average.gte": f.minRating,
      // Sorting by rating needs a vote floor, or obscure 10/10 films with 2 votes win.
      "vote_count.gte": sort === "vote_average.desc" ? 300 : 20,
      with_original_language: f.language,
      page: f.page ?? 1,
    },
    HOUR,
  );
  return toPage(data);
}

export async function similarMovies(tmdbId: number): Promise<MovieSummary[]> {
  // TMDB's "recommendations" endpoint is usually better than "similar"; fall back if empty.
  const recs = await tmdbGet<TmdbPaged<TmdbMovieSummary>>(
    `/movie/${tmdbId}/recommendations`,
    {},
    24 * HOUR,
  );
  if (recs.results.length >= 6) return toPage(recs).results;
  const similar = await tmdbGet<TmdbPaged<TmdbMovieSummary>>(
    `/movie/${tmdbId}/similar`,
    {},
    24 * HOUR,
  );
  return toPage(similar).results;
}

export async function movieGenres(): Promise<{ id: number; name: string }[]> {
  const data = await tmdbGet<TmdbGenreList>("/genre/movie/list", {}, 7 * 24 * HOUR);
  return data.genres;
}

export async function searchPeople(query: string): Promise<TmdbPersonSummary[]> {
  const data = await tmdbGet<TmdbPaged<TmdbPersonSummary>>(
    "/search/person",
    { query, include_adult: false },
    10 * 60,
  );
  return data.results.slice(0, 12);
}

export async function getPerson(id: number): Promise<TmdbPersonSummary | null> {
  try {
    return await tmdbGet<TmdbPersonSummary>(`/person/${id}`, {}, 7 * 24 * HOUR);
  } catch {
    return null;
  }
}
