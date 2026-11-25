/**
 * Pure mapping from TMDB responses to our own shapes. Kept free of I/O so the rules
 * (which credits we keep, how dates parse) are unit-tested.
 */
import { isMetaKeyword } from "@/algorithms/features";
import type { TmdbMovieDetails, TmdbMovieSummary } from "./types";

/** How many billed cast members we store per movie. See ARCHITECTURE.md section 6. */
export const CAST_LIMIT = 15;
export const KEYWORD_LIMIT = 20;

export type MovieSummary = {
  tmdbId: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  genreIds: number[];
  voteAverage: number;
  voteCount: number;
  popularity: number;
};

export function parseDate(value: string | undefined | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function mapSummary(m: TmdbMovieSummary): MovieSummary {
  return {
    tmdbId: m.id,
    title: m.title,
    year: m.release_date ? m.release_date.slice(0, 4) || null : null,
    posterPath: m.poster_path,
    backdropPath: m.backdrop_path,
    overview: m.overview ?? "",
    genreIds: m.genre_ids ?? [],
    voteAverage: m.vote_average ?? 0,
    voteCount: m.vote_count ?? 0,
    popularity: m.popularity ?? 0,
  };
}

/** Drop adult titles and obvious junk (no poster and almost no votes). */
export function isListable(m: TmdbMovieSummary): boolean {
  return !m.adult && !!m.title && (m.poster_path !== null || (m.vote_count ?? 0) > 20);
}

export type MappedCredit = {
  personId: number;
  name: string;
  profilePath: string | null;
  department: string | null;
  role: "DIRECTOR" | "CAST";
  castOrder: number | null;
  character: string | null;
};

/** Directors plus the top-billed cast, de-duplicated (TMDB sometimes repeats people). */
export function mapCredits(details: TmdbMovieDetails): MappedCredit[] {
  const out: MappedCredit[] = [];
  const seen = new Set<string>();
  const push = (c: MappedCredit) => {
    const key = `${c.personId}:${c.role}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(c);
  };

  for (const crew of details.credits?.crew ?? []) {
    if (crew.job !== "Director") continue;
    push({
      personId: crew.id,
      name: crew.name,
      profilePath: crew.profile_path,
      department: crew.known_for_department ?? "Directing",
      role: "DIRECTOR",
      castOrder: null,
      character: null,
    });
  }
  const cast = [...(details.credits?.cast ?? [])]
    .sort((a, b) => a.order - b.order)
    .slice(0, CAST_LIMIT);
  for (const c of cast) {
    push({
      personId: c.id,
      name: c.name,
      profilePath: c.profile_path,
      department: c.known_for_department ?? "Acting",
      role: "CAST",
      castOrder: c.order,
      character: c.character?.slice(0, 200) || null,
    });
  }
  return out;
}

export function mapKeywords(details: TmdbMovieDetails) {
  return (details.keywords?.keywords ?? [])
    .filter((k) => !isMetaKeyword(k.name))
    .slice(0, KEYWORD_LIMIT);
}
