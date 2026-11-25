/**
 * Build TMDB image CDN URLs. We never store image files ourselves (TMDB terms);
 * we only store the `poster_path` / `backdrop_path` fragments TMDB gives us.
 * Sizes: https://developer.themoviedb.org/docs/image-basics
 */
const BASE = "https://image.tmdb.org/t/p";

export type PosterSize = "w185" | "w342" | "w500" | "w780";
export type BackdropSize = "w780" | "w1280" | "original";
export type ProfileSize = "w185" | "h632";

export function posterUrl(path: string | null | undefined, size: PosterSize = "w342") {
  return path ? `${BASE}/${size}${path}` : null;
}
export function backdropUrl(path: string | null | undefined, size: BackdropSize = "w1280") {
  return path ? `${BASE}/${size}${path}` : null;
}
export function profileUrl(path: string | null | undefined, size: ProfileSize = "w185") {
  return path ? `${BASE}/${size}${path}` : null;
}
