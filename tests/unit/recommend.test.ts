import { describe, expect, it } from "vitest";
import { buildTasteProfile } from "@/algorithms/taste";
import { describeReason, qualityPrior, recommend } from "@/algorithms/recommend";
import { G, K, P, film, sciFiFan } from "./algo-fixtures";

const diary = sciFiFan();
const profile = buildTasteProfile(diary);
const seeds = diary.map((d) => ({ movie: d.movie, signal: profile.signals.get(d.movie.id)! }));
const watched = new Set(diary.map((d) => d.movie.id));

const dune = film({
  id: 201,
  title: "Dune",
  genres: [G.scifi, G.drama],
  directors: [P.villeneuve],
  keywords: [K.dystopia],
  year: 2021,
});
const sicario = film({
  id: 202,
  title: "Sicario",
  genres: [G.thriller, G.drama],
  directors: [P.villeneuve],
  year: 2015,
});
const prisoners = film({
  id: 205,
  title: "Prisoners",
  genres: [G.thriller, G.drama],
  directors: [P.villeneuve],
  year: 2013,
});
const comedy = film({
  id: 203,
  title: "Funny People",
  genres: [G.comedy],
  directors: [P.apatow],
  cast: [{ ...P.rudd, order: 0 }],
});
const neutral = film({ id: 204, title: "Unknown", genres: [G.mystery], year: 1960 });

describe("recommendations", () => {
  const recs = recommend({
    profile,
    seeds,
    exclude: watched,
    candidates: [comedy, neutral, sicario, dune, prisoners, diary[0].movie],
  });

  it("puts the closest match first", () => {
    expect(recs[0].movieId).toBe(dune.id);
  });

  it("never recommends watched films", () => {
    expect(recs.some((r) => watched.has(r.movieId))).toBe(false);
  });

  it("never recommends films it predicts the user would dislike", () => {
    expect(recs.some((r) => r.movieId === comedy.id)).toBe(false);
  });

  it("caps films per director for variety", () => {
    const villeneuve = recs.filter((r) => [dune.id, sicario.id, prisoners.id].includes(r.movieId));
    expect(villeneuve).toHaveLength(2);
  });

  it("explains itself with liked films and features", () => {
    const text = recs[0].reasons.map(describeReason).join(" | ");
    expect(text).toMatch(/Because you rated (Arrival|Blade Runner 2049)/);
    expect(text).toMatch(/Villeneuve/);
  });

  it("returns nothing for an empty candidate list", () => {
    expect(recommend({ profile, seeds, exclude: watched, candidates: [] })).toEqual([]);
  });
});

describe("quality prior", () => {
  it("rewards well-rated films but distrusts tiny vote counts", () => {
    expect(qualityPrior(film({ voteAverage: 8.5, voteCount: 20000 }))).toBeGreaterThan(0.15);
    expect(qualityPrior(film({ voteAverage: 10, voteCount: 2 }))).toBeLessThan(0.02);
  });
});
