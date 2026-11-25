/**
 * RECOMMENDATIONS v1 — content-based. Documented in docs/ALGORITHMS.md §2.
 *
 * For each unseen candidate film:
 *
 * 1. Per-dimension match. For dimension D (genre, keyword, director, actor, decade):
 *
 *        match_D = Σ_f taste(f) · w(f)  /  sqrt(Σ_f w(f))
 *
 *    over the candidate's features f in D. taste(f) is the user's affinity (0 if unknown).
 *    Dividing by sqrt(total weight) is a compromise between a SUM (rewards films with
 *    many features, e.g. 15 cast members) and a MEAN (one great match among many
 *    unknowns gets diluted).
 *
 * 2. Content score = Σ_D DIM_WEIGHT[D] · match_D.
 *
 * 3. Quality prior. A small boost from TMDB's Bayesian-averaged vote, so that among
 *    equally matching films, well-regarded ones come first:
 *
 *        quality = (v·R + m·C) / (v + m)        R = vote average, v = vote count,
 *                                               C = 6.5 (typical), m = 200
 *        prior   = (quality − C) / 10
 *
 * 4. score = content + PRIOR_WEIGHT · prior.
 *
 * 5. Diversity re-rank: at most MAX_PER_DIRECTOR films per director in the final list,
 *    so one beloved director doesn't fill every slot.
 *
 * Every result carries REASONS: the films in the user's diary it most resembles
 * ("because you rated X and Y highly"), and the features that contributed most.
 */
import { featuresOf, type Feature } from "./features";
import type { TasteProfile } from "./taste";
import type { Dimension, MovieFeatures } from "./types";
import { round } from "./math";

export const DIM_WEIGHT: Record<Dimension, number> = {
  genre: 0.3,
  keyword: 0.25,
  director: 0.2,
  actor: 0.15,
  decade: 0.1,
};
export const PRIOR_WEIGHT = 0.15;
export const MAX_PER_DIRECTOR = 2;
const PRIOR_C = 6.5;
const PRIOR_M = 200;

export type Reason =
  | { kind: "because"; titles: string[]; movieIds: number[] }
  | { kind: "director"; name: string }
  | { kind: "actor"; name: string }
  | { kind: "genre"; names: string[] }
  | { kind: "theme"; names: string[] }
  | { kind: "decade"; name: string }
  | { kind: "acclaimed" };

export type Recommendation = {
  movieId: number;
  score: number;
  breakdown: Record<Dimension | "prior", number>;
  reasons: Reason[];
};

export type SeedFilm = { movie: MovieFeatures; signal: number };

export function qualityPrior(movie: MovieFeatures): number {
  const R = movie.voteAverage ?? PRIOR_C;
  const v = movie.voteCount ?? 0;
  const quality = (v * R + PRIOR_M * PRIOR_C) / (v + PRIOR_M);
  return (quality - PRIOR_C) / 10;
}

type Contribution = { feature: Feature; value: number };

export function scoreCandidate(profile: TasteProfile, movie: MovieFeatures) {
  const byDim = new Map<Dimension, { num: number; weight: number; contribs: Contribution[] }>();
  for (const f of featuresOf(movie)) {
    const taste = profile.vector.get(f.key) ?? 0;
    const acc = byDim.get(f.dim) ?? { num: 0, weight: 0, contribs: [] };
    acc.num += taste * f.weight;
    acc.weight += f.weight;
    if (taste !== 0) acc.contribs.push({ feature: f, value: taste * f.weight });
    byDim.set(f.dim, acc);
  }

  const breakdown = { genre: 0, keyword: 0, director: 0, actor: 0, decade: 0, prior: 0 };
  let content = 0;
  const contributions: Contribution[] = [];
  for (const [dim, acc] of byDim) {
    const match = acc.weight > 0 ? acc.num / Math.sqrt(acc.weight) : 0;
    breakdown[dim] = round(DIM_WEIGHT[dim] * match, 4);
    content += DIM_WEIGHT[dim] * match;
    for (const c of acc.contribs)
      contributions.push({ feature: c.feature, value: DIM_WEIGHT[dim] * c.value });
  }
  breakdown.prior = round(PRIOR_WEIGHT * qualityPrior(movie), 4);
  return { score: content + breakdown.prior, breakdown, contributions };
}

/**
 * Which liked diary films does this candidate most resemble? Similarity = weighted
 * overlap of features, counting directors and leads most. Only seeds the user liked
 * (positive signal) are used, so we never say "because you rated X" for a film they
 * disliked.
 */
export function closestSeeds(movie: MovieFeatures, seeds: SeedFilm[], limit = 2): SeedFilm[] {
  const cand = new Map(featuresOf(movie).map((f) => [f.key, f]));
  const BOOST: Record<Dimension, number> = {
    director: 3,
    actor: 1.5,
    genre: 1,
    keyword: 2,
    decade: 0.3,
  };
  return seeds
    .filter((s) => s.signal > 0 && s.movie.id !== movie.id)
    .map((s) => {
      let overlap = 0;
      for (const f of featuresOf(s.movie)) {
        const c = cand.get(f.key);
        if (c) overlap += BOOST[f.dim] * Math.min(c.weight, f.weight);
      }
      return { seed: s, overlap: overlap * s.signal };
    })
    .filter((x) => x.overlap >= 2) // demand a real resemblance, not one shared genre
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, limit)
    .map((x) => x.seed);
}

function reasonsFor(
  contributions: Contribution[],
  seeds: SeedFilm[],
  movie: MovieFeatures,
  prior: number,
): Reason[] {
  const reasons: Reason[] = [];
  const close = closestSeeds(movie, seeds);
  if (close.length) {
    reasons.push({
      kind: "because",
      titles: close.map((s) => s.movie.title),
      movieIds: close.map((s) => s.movie.id),
    });
  }
  const positive = contributions.filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  const best = (dim: Dimension) => positive.filter((c) => c.feature.dim === dim);
  const director = best("director")[0];
  if (director) reasons.push({ kind: "director", name: director.feature.name });
  const actor = best("actor")[0];
  if (actor && actor.value > 0.02) reasons.push({ kind: "actor", name: actor.feature.name });
  const themes = best("keyword").slice(0, 2);
  if (themes.length) reasons.push({ kind: "theme", names: themes.map((t) => t.feature.name) });
  const genres = best("genre").slice(0, 2);
  if (genres.length) reasons.push({ kind: "genre", names: genres.map((g) => g.feature.name) });
  const decade = best("decade")[0];
  if (decade && reasons.length < 2) reasons.push({ kind: "decade", name: decade.feature.name });
  if (prior > 0.02 && reasons.length < 2) reasons.push({ kind: "acclaimed" });
  return reasons.slice(0, 3);
}

export function recommend(input: {
  profile: TasteProfile;
  candidates: MovieFeatures[];
  /** Films to exclude: watched, on the watchlist. */
  exclude: Set<number>;
  /** The user's diary films with their signals, for "because you rated…" reasons. */
  seeds: SeedFilm[];
  limit?: number;
}): Recommendation[] {
  const { profile, candidates, exclude, seeds, limit = 24 } = input;

  const scored = new Map<number, { rec: Recommendation; movie: MovieFeatures }>();
  for (const movie of candidates) {
    if (exclude.has(movie.id) || scored.has(movie.id)) continue;
    const { score, breakdown, contributions } = scoreCandidate(profile, movie);
    scored.set(movie.id, {
      movie,
      rec: {
        movieId: movie.id,
        score: round(score, 4),
        breakdown,
        reasons: reasonsFor(contributions, seeds, movie, breakdown.prior),
      },
    });
  }

  // Diversity re-rank: walk the list best-first and cap films per director.
  const perDirector = new Map<number, number>();
  const out: Recommendation[] = [];
  for (const { rec, movie } of [...scored.values()].sort(
    (a, b) => b.rec.score - a.rec.score || a.movie.id - b.movie.id,
  )) {
    if (rec.score <= 0) break; // never recommend films we predict they'd dislike
    if (movie.directors.some((d) => (perDirector.get(d.id) ?? 0) >= MAX_PER_DIRECTOR)) continue;
    for (const d of movie.directors) perDirector.set(d.id, (perDirector.get(d.id) ?? 0) + 1);
    out.push(rec);
    if (out.length >= limit) break;
  }
  return out;
}

/** Plain-English rendering of a reason (the UI uses this). */
export function describeReason(r: Reason): string {
  switch (r.kind) {
    case "because":
      return r.titles.length === 1
        ? `Because you rated ${r.titles[0]} highly`
        : `Because you rated ${r.titles.join(" and ")} highly`;
    case "director":
      return `Directed by ${r.name}, whose films you rate highly`;
    case "actor":
      return `With ${r.name}`;
    case "theme":
      return `Themes you return to: ${r.names.join(", ")}`;
    case "genre":
      return `${r.names.join(" / ")}, a favourite of yours`;
    case "decade":
      return `From the ${r.name}, an era you like`;
    case "acclaimed":
      return "Widely acclaimed";
  }
}
