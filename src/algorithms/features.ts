/**
 * Turning a film into weighted features.
 *
 * Every feature has a string key, e.g. "g:878" (genre 878, Science Fiction),
 * "d:137427" (a director), "a:1245" (an actor), "k:4565" (a keyword), "y:1990" (decade).
 * The weight says how strongly the film "has" that feature:
 * - genres, directors, decade: 1
 * - keywords: 1 / sqrt(number of keywords), so a film with 20 keywords doesn't
 *   outweigh its genres; together a film's keywords sum to sqrt(n), not n.
 * - cast: by billing. Leads (order 0-2) 1.0, supporting (3-7) 0.5, the rest 0.2.
 *   Being the lead says more about a film than being 12th billed.
 */
import type { Dimension, MovieFeatures } from "./types";

export type Feature = { key: string; dim: Dimension; weight: number; name: string };

export const PREFIX: Record<Dimension, string> = {
  genre: "g:",
  keyword: "k:",
  director: "d:",
  actor: "a:",
  decade: "y:",
};

export function castWeight(order: number): number {
  if (order <= 2) return 1;
  if (order <= 7) return 0.5;
  return 0.2;
}

export function decadeOf(year: number | null): number | null {
  return year === null ? null : Math.floor(year / 10) * 10;
}

/**
 * TMDB keywords that describe the release, not the film's content (credit stingers,
 * formats, source notes). They'd make "themes" like "duringcreditsstinger", so they're
 * ignored by the taste profile, recommendations and the movie page.
 */
const META_KEYWORDS = new Set([
  "duringcreditsstinger",
  "aftercreditsstinger",
  "post-credits scene",
  "mid-credits scene",
  "3d",
  "imax",
  "woman director",
  "remake",
  "sequel",
  "prequel",
  "live action remake",
  "duplicate",
]);

export function isMetaKeyword(name: string): boolean {
  return META_KEYWORDS.has(name.trim().toLowerCase());
}

export function featuresOf(movie: MovieFeatures): Feature[] {
  const out: Feature[] = [];
  for (const g of movie.genres)
    out.push({ key: PREFIX.genre + g.id, dim: "genre", weight: 1, name: g.name });
  const keywords = movie.keywords.filter((k) => !isMetaKeyword(k.name));
  const kw = keywords.length ? 1 / Math.sqrt(keywords.length) : 0;
  for (const k of keywords)
    out.push({ key: PREFIX.keyword + k.id, dim: "keyword", weight: kw, name: k.name });
  for (const d of movie.directors)
    out.push({ key: PREFIX.director + d.id, dim: "director", weight: 1, name: d.name });
  for (const a of movie.cast)
    out.push({ key: PREFIX.actor + a.id, dim: "actor", weight: castWeight(a.order), name: a.name });
  const decade = decadeOf(movie.year);
  if (decade !== null)
    out.push({ key: PREFIX.decade + decade, dim: "decade", weight: 1, name: `${decade}s` });
  return out;
}

export function dimOfKey(key: string): Dimension {
  const p = key.slice(0, 2);
  return (Object.entries(PREFIX).find(([, v]) => v === p)?.[0] ?? "genre") as Dimension;
}
