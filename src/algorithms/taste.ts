/**
 * TASTE PROFILE
 *
 * Input: a user's diary (watched films, most of them rated).
 * Output: how much they like each genre, theme (keyword), director, actor and decade,
 * plus human-readable labels. Documented in docs/ALGORITHMS.md §1.
 *
 * Step 1 — Personal baseline. People use the scale differently: for a harsh rater a 7/10
 * is high praise, for a generous one it's lukewarm. So each rating becomes a SIGNAL
 * relative to the user's own mean:
 *
 *     signal = clamp((rating − userMean) / SPREAD, −2, 2)        SPREAD = 2.5 points
 *
 * Unrated-but-watched films get a small positive signal (UNRATED_SIGNAL): choosing to
 * watch something is weak evidence of interest.
 *
 * Step 2 — Accumulate per feature, with shrinkage:
 *
 *     affinity(f) = Σ signal_i · w_i(f)  /  (Σ w_i(f) + K)        K = 2
 *
 * where w_i(f) is how strongly film i has feature f (see features.ts). Without K, one
 * film you loved would make its director your #1 director with a perfect score. K acts
 * like two "neutral" films already counted, so a feature needs several consistent
 * ratings before its affinity gets large. Affinity is roughly in [−2, 2].
 *
 * `support(f) = Σ w_i(f)` is kept too: how much evidence backs the affinity.
 */
import { DIMENSIONS, type DiaryItem, type Dimension, type Named } from "./types";
import { featuresOf, type Feature } from "./features";
import { clamp, mean, round, type SparseVector } from "./math";

export const SPREAD = 2.5;
export const UNRATED_SIGNAL = 0.15;
export const SHRINKAGE_K = 2;
/** Used when a user has no ratings at all (mid-scale). */
const DEFAULT_MEAN = 6;

export type Affinity = {
  key: string;
  dim: Dimension;
  name: string;
  affinity: number;
  support: number;
  /** How many films contributed. */
  count: number;
};

export type TasteProfile = {
  filmCount: number;
  ratedCount: number;
  meanRating: number | null;
  /** Feature key → affinity, for similarity maths. */
  vector: SparseVector;
  /** Feature key → details, for explanations. */
  features: Map<string, Affinity>;
  /** Signal for each diary film (movie id → signal), reused by recommendations. */
  signals: Map<number, number>;
};

export function signalFor(rating: number | null, userMean: number): number {
  if (rating === null) return UNRATED_SIGNAL;
  return clamp((rating - userMean) / SPREAD, -2, 2);
}

export function buildTasteProfile(diary: DiaryItem[]): TasteProfile {
  const ratings = diary.flatMap((d) => (d.rating === null ? [] : [d.rating]));
  const userMean = ratings.length ? mean(ratings) : DEFAULT_MEAN;

  const sums = new Map<string, { f: Feature; weighted: number; support: number; count: number }>();
  const signals = new Map<number, number>();

  for (const item of diary) {
    const s = signalFor(item.rating, userMean);
    signals.set(item.movie.id, s);
    for (const f of featuresOf(item.movie)) {
      const acc = sums.get(f.key) ?? { f, weighted: 0, support: 0, count: 0 };
      acc.weighted += s * f.weight;
      acc.support += f.weight;
      acc.count += 1;
      sums.set(f.key, acc);
    }
  }

  const vector: SparseVector = new Map();
  const features = new Map<string, Affinity>();
  for (const [key, { f, weighted, support, count }] of sums) {
    const affinity = weighted / (support + SHRINKAGE_K);
    vector.set(key, affinity);
    features.set(key, { key, dim: f.dim, name: f.name, affinity, support, count });
  }

  return {
    filmCount: diary.length,
    ratedCount: ratings.length,
    meanRating: ratings.length ? userMean : null,
    vector,
    features,
    signals,
  };
}

/**
 * Ranked preferences in one dimension. `minCount` hides features seen in too few films
 * (e.g. an actor from one movie) so the top lists reflect patterns, not one-offs.
 */
export function topAffinities(
  profile: TasteProfile,
  dim: Dimension,
  opts: { limit?: number; minCount?: number; direction?: "like" | "dislike" } = {},
): Affinity[] {
  const { limit = 5, minCount = 2, direction = "like" } = opts;
  const sign = direction === "like" ? 1 : -1;
  return [...profile.features.values()]
    .filter((a) => a.dim === dim && a.count >= minCount && sign * a.affinity > 0)
    .sort((a, b) => sign * b.affinity - sign * a.affinity || b.support - a.support)
    .slice(0, limit);
}

// ─── Human-readable summary ─────────────────────────────────────────────────

/** Evocative names for common genre pairings (TMDB genre names). */
const GENRE_PAIR_NAMES: Record<string, string> = {
  "Mystery+Thriller": "puzzle-box thrillers",
  "Crime+Thriller": "crime thrillers",
  "Drama+Thriller": "psychological dramas",
  "Horror+Thriller": "slow-dread horror",
  "Horror+Mystery": "supernatural mysteries",
  "Drama+Science Fiction": "cerebral science fiction",
  "Adventure+Science Fiction": "space adventures",
  "Action+Science Fiction": "sci-fi action",
  "Comedy+Drama": "bittersweet comedies",
  "Comedy+Romance": "romantic comedies",
  "Drama+Romance": "romantic dramas",
  "Crime+Drama": "crime dramas",
  "Drama+History": "historical dramas",
  "Drama+War": "war dramas",
  "Animation+Family": "animated family films",
  "Animation+Fantasy": "animated fantasy",
  "Adventure+Fantasy": "fantasy epics",
  "Action+Adventure": "big-screen adventures",
  "Action+Thriller": "action thrillers",
  "Documentary+Music": "music documentaries",
  "Drama+Music": "music dramas",
  "Comedy+Crime": "crime comedies",
  "Fantasy+Horror": "dark fantasy",
  "Drama+Mystery": "slow-burn mysteries",
};

export function genrePairName(a: string, b: string): string {
  const key = [a, b].sort().join("+");
  return GENRE_PAIR_NAMES[key] ?? `${a.toLowerCase()} and ${b.toLowerCase()}`;
}

export type TasteSummary = {
  /** e.g. "Drawn to cerebral science fiction and slow-burn mysteries" */
  headline: string | null;
  traits: string[];
  top: Record<Dimension, Affinity[]>;
  dislikes: Affinity[];
  /** Enough data to say anything meaningful? */
  sufficient: boolean;
};

/** Minimum rated films before we describe someone's taste. */
export const MIN_FILMS_FOR_TASTE = 5;

/**
 * Turn a profile into sentences. Genre pairs come from the user's best-loved films that
 * share BOTH of two top genres, which is what gives "psychological thriller" rather than
 * "thriller and drama" when the evidence supports it.
 */
export function summarizeTaste(profile: TasteProfile, diary: DiaryItem[]): TasteSummary {
  const top = Object.fromEntries(
    DIMENSIONS.map((dim) => [
      dim,
      topAffinities(profile, dim, { limit: dim === "keyword" ? 8 : 5, minCount: 2 }),
    ]),
  ) as Record<Dimension, Affinity[]>;
  const dislikes = topAffinities(profile, "genre", { direction: "dislike", limit: 3, minCount: 3 });
  const sufficient = profile.filmCount >= MIN_FILMS_FOR_TASTE;

  // Genre pairs among liked films (positive signal), weighted by signal.
  const pairScore = new Map<string, { a: string; b: string; score: number }>();
  for (const item of diary) {
    const s = profile.signals.get(item.movie.id) ?? 0;
    if (s <= 0) continue;
    const g = item.movie.genres.map((x) => x.name).sort();
    for (let i = 0; i < g.length; i++)
      for (let j = i + 1; j < g.length; j++) {
        const key = `${g[i]}+${g[j]}`;
        const cur = pairScore.get(key) ?? { a: g[i], b: g[j], score: 0 };
        cur.score += s;
        pairScore.set(key, cur);
      }
  }
  const pairs = [...pairScore.values()]
    .filter((p) => p.score >= 0.75)
    .sort((a, b) => b.score - a.score);

  let headline: string | null = null;
  if (sufficient) {
    if (pairs.length >= 2)
      headline = `Drawn to ${genrePairName(pairs[0].a, pairs[0].b)} and ${genrePairName(pairs[1].a, pairs[1].b)}`;
    else if (pairs.length === 1) headline = `Drawn to ${genrePairName(pairs[0].a, pairs[0].b)}`;
    else if (top.genre.length >= 2)
      headline = `Drawn to ${top.genre[0].name.toLowerCase()} and ${top.genre[1].name.toLowerCase()}`;
    else if (top.genre.length === 1) headline = `Drawn to ${top.genre[0].name.toLowerCase()}`;
  }

  const traits: string[] = [];
  if (sufficient) {
    if (top.director[0])
      traits.push(`Rates ${top.director[0].name}'s films above their own average`);
    if (top.keyword.length >= 2)
      traits.push(
        `Keeps returning to ${top.keyword
          .slice(0, 3)
          .map((k) => k.name)
          .join(", ")}`,
      );
    if (top.decade[0]) traits.push(`Most at home in the ${top.decade[0].name}`);
    if (top.actor[0]) traits.push(`Follows ${top.actor[0].name}`);
    if (dislikes[0]) traits.push(`Less taken with ${dislikes[0].name.toLowerCase()}`);
    if (profile.meanRating !== null) {
      const stars = profile.meanRating / 2;
      traits.push(
        stars >= 3.9 ? "A generous rater" : stars <= 2.9 ? "A tough critic" : "A measured rater",
      );
    }
  }

  return { headline, traits, top, dislikes, sufficient };
}

/** Round affinities for serialization (keeps JSON small and stable). */
export function serializeAffinity(a: Affinity) {
  return { ...a, affinity: round(a.affinity), support: round(a.support) };
}

export function namesOf(items: Named[]) {
  return items.map((i) => i.name);
}
