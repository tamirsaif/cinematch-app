/**
 * TASTE COMPATIBILITY — documented in docs/ALGORITHMS.md §3.
 *
 * Four components, each a number in [0, 1] with its own explanation:
 *
 * 1. RATING AGREEMENT (weight 0.40) — films both have rated. Each rating is centred on
 *    its rater's own mean (so a harsh and a generous rater who rank films the same way
 *    still agree). Per film:  agreement = 1 − min(1, |Δa − Δb| / 5),  where Δ = rating −
 *    mean on the 1..10 scale. 5 points = 2.5 stars apart counts as total disagreement.
 *    Component = mean agreement.
 *
 * 2. GENRE SIMILARITY (0.20) — cosine similarity of the two genre-affinity vectors,
 *    mapped from [−1, 1] to [0, 1].
 *
 * 3. PEOPLE OVERLAP (0.15) — directors and actors each person cares about: explicit
 *    favourites plus their top-5 liked directors and actors from the taste profile.
 *    Jaccard index |A ∩ B| / |A ∪ B|, scaled ×2 and capped at 1 (sharing a third of
 *    your people is already a strong signal).
 *
 * 4. OVERALL PREFERENCE (0.25) — cosine similarity over the full taste vector (genres,
 *    themes, people, decades), mapped to [0, 1].
 *
 * Missing components (e.g. no shared films yet) are dropped and the remaining weights
 * renormalised.
 *
 * CONFIDENCE. A score from 2 shared films is mostly noise. We measure evidence as
 *
 *     c_shared  = n_shared / (n_shared + 6)          n_shared = films both rated
 *     c_profile = n_min / (n_min + 20)              n_min = smaller rated-film count
 *     confidence = 0.6 · c_shared + 0.4 · c_profile   (in [0, 1))
 *
 * and SHRINK the raw score toward a neutral 50% in proportion to missing confidence:
 *
 *     shown = 0.5 + (raw − 0.5) · sqrt(confidence)
 *     range = shown ± 0.25 · (1 − confidence)
 *
 * With too little data (n_min < 5, or n_shared < 2 while n_min < 20) we return
 * `status: "insufficient"` and no number at all.
 */
import { cosine, round, slice, toUnit } from "./math";
import { PREFIX } from "./features";
import { topAffinities, type Affinity, type TasteProfile } from "./taste";

export const WEIGHTS = { ratings: 0.4, genres: 0.2, people: 0.15, overall: 0.25 } as const;
type ComponentKey = keyof typeof WEIGHTS;

export type CompatUser = {
  profile: TasteProfile;
  /** movieId → rating 1..10 (rated films only) */
  ratings: Map<number, number>;
  /** Explicit favourite directors/actors (TMDB person ids) with names. */
  favoritePeople: { id: number; name: string }[];
};

export type SharedFilm = { movieId: number; title: string; a: number; b: number };

export type Component = {
  key: ComponentKey;
  label: string;
  score: number;
  weight: number;
  explanation: string;
};

export type Compatibility =
  | {
      status: "insufficient";
      sharedCount: number;
      ratedCounts: [number, number];
      /** What would make it work, for the UI. */
      need: string;
    }
  | {
      status: "ok";
      score: number; // 0..1, after shrinkage
      raw: number;
      range: [number, number];
      confidence: number;
      confidenceLabel: "low" | "medium" | "high";
      components: Component[];
      similarities: string[];
      differences: string[];
      /** Shared films with the biggest disagreement, most different first. */
      splitFilms: SharedFilm[];
      /** Shared films both loved. */
      sharedFavorites: SharedFilm[];
      sharedCount: number;
    };

export const MIN_RATED = 5;

export function confidenceOf(nShared: number, nMin: number): number {
  return 0.6 * (nShared / (nShared + 6)) + 0.4 * (nMin / (nMin + 20));
}

export function shrink(raw: number, confidence: number) {
  const score = 0.5 + (raw - 0.5) * Math.sqrt(confidence);
  const half = 0.25 * (1 - confidence);
  return {
    score,
    range: [Math.max(0, score - half), Math.min(1, score + half)] as [number, number],
  };
}

function meanOf(ratings: Map<number, number>) {
  let s = 0;
  for (const r of ratings.values()) s += r;
  return ratings.size ? s / ratings.size : 0;
}

function peopleSet(u: CompatUser): Map<number, string> {
  const out = new Map<number, string>();
  for (const p of u.favoritePeople) out.set(p.id, p.name);
  for (const dim of ["director", "actor"] as const) {
    for (const a of topAffinities(u.profile, dim, { limit: 5, minCount: 2 }))
      out.set(Number(a.key.slice(2)), a.name);
  }
  return out;
}

export function computeCompatibility(
  A: CompatUser,
  B: CompatUser,
  titles: Map<number, string>,
): Compatibility {
  const nA = A.ratings.size;
  const nB = B.ratings.size;
  const nMin = Math.min(nA, nB);

  // Shared rated films, with centred ratings.
  const meanA = meanOf(A.ratings);
  const meanB = meanOf(B.ratings);
  const shared: (SharedFilm & { agreement: number })[] = [];
  for (const [movieId, a] of A.ratings) {
    const b = B.ratings.get(movieId);
    if (b === undefined) continue;
    const gap = Math.abs(a - meanA - (b - meanB));
    shared.push({
      movieId,
      title: titles.get(movieId) ?? "Untitled",
      a,
      b,
      agreement: 1 - Math.min(1, gap / 5),
    });
  }
  const nShared = shared.length;

  if (nMin < MIN_RATED || (nShared < 2 && nMin < 20)) {
    return {
      status: "insufficient",
      sharedCount: nShared,
      ratedCounts: [nA, nB],
      need:
        nMin < MIN_RATED
          ? `Each of you needs at least ${MIN_RATED} rated films.`
          : "Rate a few films you've both seen to compare.",
    };
  }

  const components: Component[] = [];

  if (nShared > 0) {
    const score = shared.reduce((s, f) => s + f.agreement, 0) / nShared;
    components.push({
      key: "ratings",
      label: "Rating agreement",
      score,
      weight: WEIGHTS.ratings,
      explanation: `You've both rated ${nShared} of the same film${nShared === 1 ? "" : "s"}, and ${
        score >= 0.75
          ? "mostly agree"
          : score >= 0.55
            ? "agree more often than not"
            : "often disagree"
      }.`,
    });
  }

  const genreSim = cosine(
    slice(A.profile.vector, PREFIX.genre),
    slice(B.profile.vector, PREFIX.genre),
  );
  if (genreSim !== null) {
    const score = toUnit(genreSim);
    components.push({
      key: "genres",
      label: "Genre preferences",
      score,
      weight: WEIGHTS.genres,
      explanation:
        score >= 0.75
          ? "You're drawn to the same kinds of films."
          : score >= 0.55
            ? "Your genre tastes overlap in places."
            : "You gravitate to different genres.",
    });
  }

  const pa = peopleSet(A);
  const pb = peopleSet(B);
  if (pa.size > 0 && pb.size > 0) {
    const common = [...pa.keys()].filter((id) => pb.has(id));
    const union = new Set([...pa.keys(), ...pb.keys()]).size;
    const score = Math.min(1, (2 * common.length) / union);
    components.push({
      key: "people",
      label: "Directors and actors",
      score,
      weight: WEIGHTS.people,
      explanation: common.length
        ? `You share ${common.length === 1 ? "a favourite" : `${common.length} favourites`}: ${common
            .slice(0, 3)
            .map((id) => pa.get(id))
            .join(", ")}.`
        : "No favourite directors or actors in common yet.",
    });
  }

  const overallSim = cosine(A.profile.vector, B.profile.vector);
  if (overallSim !== null) {
    const score = toUnit(overallSim);
    components.push({
      key: "overall",
      label: "Overall taste",
      score,
      weight: WEIGHTS.overall,
      explanation:
        score >= 0.75
          ? "Your taste profiles point the same way."
          : score >= 0.55
            ? "Your taste profiles are broadly aligned."
            : "Your taste profiles pull in different directions.",
    });
  }

  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  const raw = components.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight;
  const confidence = confidenceOf(nShared, nMin);
  const { score, range } = shrink(raw, confidence);

  return {
    status: "ok",
    score: round(score),
    raw: round(raw),
    range: [round(range[0]), round(range[1])],
    confidence: round(confidence),
    confidenceLabel: confidence >= 0.65 ? "high" : confidence >= 0.4 ? "medium" : "low",
    components: components.map((c) => ({
      ...c,
      score: round(c.score),
      weight: round(c.weight / totalWeight),
    })),
    ...similaritiesAndDifferences(A.profile, B.profile),
    splitFilms: shared
      .filter((f) => f.agreement < 0.6)
      .sort((x, y) => x.agreement - y.agreement)
      .slice(0, 3)
      .map(({ movieId, title, a, b }) => ({ movieId, title, a, b })),
    sharedFavorites: shared
      .filter((f) => f.a >= 8 && f.b >= 8)
      .sort((x, y) => y.a + y.b - (x.a + x.b))
      .slice(0, 4)
      .map(({ movieId, title, a, b }) => ({ movieId, title, a, b })),
    sharedCount: nShared,
  };
}

/**
 * Biggest similarities: features both like (product of affinities, largest first).
 * Biggest differences: features one likes and the other dislikes.
 */
function similaritiesAndDifferences(A: TasteProfile, B: TasteProfile) {
  type Pair = { a: Affinity; b: Affinity; product: number };
  const pairs: Pair[] = [];
  for (const [key, a] of A.features) {
    const b = B.features.get(key);
    if (!b || a.count < 2 || b.count < 2) continue;
    pairs.push({ a, b, product: a.affinity * b.affinity });
  }
  const phrase = (x: Affinity) =>
    x.dim === "director"
      ? `${x.name}'s films`
      : x.dim === "keyword"
        ? `films about ${x.name}`
        : x.dim === "decade"
          ? `the ${x.name}`
          : x.dim === "genre"
            ? x.name.toLowerCase()
            : x.name;

  const similarities = pairs
    .filter((p) => p.a.affinity > 0.1 && p.b.affinity > 0.1)
    .sort((x, y) => y.product - x.product)
    .slice(0, 4)
    .map((p) => `You both love ${phrase(p.a)}`);

  const differences = pairs
    .filter((p) => p.product < -0.02)
    .sort((x, y) => x.product - y.product)
    .slice(0, 3)
    .map((p) =>
      p.a.affinity > 0
        ? `You love ${phrase(p.a)}; they're less keen`
        : `They love ${phrase(p.a)}; you're less keen`,
    );

  return { similarities, differences };
}
