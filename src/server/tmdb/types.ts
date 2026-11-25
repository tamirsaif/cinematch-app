/** The parts of TMDB v3 responses we use. https://developer.themoviedb.org/reference */

export type TmdbMovieSummary = {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview?: string;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  original_language?: string;
  adult?: boolean;
};

export type TmdbPaged<T> = {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
};

export type TmdbCastMember = {
  id: number;
  name: string;
  character?: string;
  order: number;
  profile_path: string | null;
  known_for_department?: string;
};

export type TmdbCrewMember = {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
  known_for_department?: string;
};

export type TmdbMovieDetails = Omit<TmdbMovieSummary, "genre_ids"> & {
  runtime: number | null;
  tagline?: string | null;
  genres: { id: number; name: string }[];
  credits?: { cast: TmdbCastMember[]; crew: TmdbCrewMember[] };
  keywords?: { keywords: { id: number; name: string }[] };
};

export type TmdbGenreList = { genres: { id: number; name: string }[] };

export type TmdbPersonSummary = {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department?: string;
  popularity?: number;
};
