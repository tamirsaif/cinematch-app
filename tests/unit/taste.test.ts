import { describe, expect, it } from "vitest";
import {
  buildTasteProfile,
  signalFor,
  summarizeTaste,
  topAffinities,
  SHRINKAGE_K,
} from "@/algorithms/taste";
import { featuresOf } from "@/algorithms/features";
import { viewingStats } from "@/algorithms/stats";
import { G, P, film, rated, sciFiFan } from "./algo-fixtures";

describe("signals are relative to the user's own mean", () => {
  it("a 7 from a harsh rater is positive; from a generous one it's negative", () => {
    expect(signalFor(7, 5)).toBeGreaterThan(0);
    expect(signalFor(7, 9)).toBeLessThan(0);
  });
  it("unrated films count as a small positive", () => {
    expect(signalFor(null, 6)).toBeGreaterThan(0);
    expect(signalFor(null, 6)).toBeLessThan(0.5);
  });
  it("is capped", () => {
    expect(signalFor(10, 1)).toBe(2);
  });
});

describe("features", () => {
  it("weights leads above supporting cast and spreads keyword weight", () => {
    const f = featuresOf(
      film({
        cast: [
          { id: 1, name: "Lead", order: 0 },
          { id: 2, name: "Bit", order: 12 },
        ],
        keywords: [
          { id: 1, name: "a" },
          { id: 2, name: "b" },
          { id: 3, name: "c" },
          { id: 4, name: "d" },
        ],
      }),
    );
    expect(f.find((x) => x.key === "a:1")!.weight).toBe(1);
    expect(f.find((x) => x.key === "a:2")!.weight).toBe(0.2);
    expect(f.find((x) => x.key === "k:1")!.weight).toBe(0.5);
  });
});

describe("taste profile", () => {
  const diary = sciFiFan();
  const profile = buildTasteProfile(diary);

  it("ranks science fiction and drama top, comedy bottom", () => {
    // Drama edges out sci-fi: every drama here was rated 7+, while sci-fi includes
    // the lukewarm Tenet (6). The algorithm should notice that.
    expect(
      topAffinities(profile, "genre")
        .slice(0, 2)
        .map((a) => a.name),
    ).toEqual(["Drama", "Science Fiction"]);
    expect(topAffinities(profile, "genre", { direction: "dislike" })[0].name).toBe("Comedy");
  });

  it("finds the favourite director", () => {
    expect(topAffinities(profile, "director")[0].name).toBe("Denis Villeneuve");
  });

  it("shrinks one-off features: a single loved film can't max out a feature", () => {
    const one = buildTasteProfile([
      rated(film({ genres: [G.horror] }), 10),
      rated(film({ genres: [G.drama] }), 2),
    ]);
    const horror = one.vector.get("g:27")!;
    // signal ≈ +1.6, shrunk by K=2: 1.6 · 1 / (1 + 2)
    expect(horror).toBeCloseTo(1.6 / (1 + SHRINKAGE_K), 5);
  });

  it("summarises taste in words", () => {
    const s = summarizeTaste(profile, diary);
    expect(s.sufficient).toBe(true);
    expect(s.headline).toMatch(/science fiction/i);
    expect(s.traits.join(" ")).toMatch(/Villeneuve/);
    expect(s.traits.join(" ")).toMatch(/tough critic|measured/);
  });

  it("says nothing with too little data", () => {
    const tiny = [rated(film({ genres: [G.scifi] }), 9)];
    expect(summarizeTaste(buildTasteProfile(tiny), tiny)).toMatchObject({
      sufficient: false,
      headline: null,
      traits: [],
    });
  });

  it("handles an empty diary", () => {
    const p = buildTasteProfile([]);
    expect(p.vector.size).toBe(0);
    expect(p.meanRating).toBeNull();
  });

  it("treats a director it has never seen as neutral", () => {
    expect(profile.vector.get(`d:${P.rudd.id}`)).toBeUndefined();
  });
});

describe("viewing stats", () => {
  it("counts films, hours, ratings and decades", () => {
    const s = viewingStats(sciFiFan());
    expect(s.films).toBe(7);
    expect(s.hours).toBe(14);
    expect(s.ratingHistogram[7]).toBe(2); // two 8s
    expect(s.decades[0]).toMatchObject({ decade: 1970, films: 1, meanRating: 4 });
    expect(s.genres[0].name).toBe("Science Fiction");
  });
});

describe("meta keywords", () => {
  it("are ignored as taste features", async () => {
    const { featuresOf } = await import("@/algorithms/features");
    const f = featuresOf(
      film({
        keywords: [
          { id: 1, name: "duringcreditsstinger" },
          { id: 2, name: "time travel" },
        ],
      }),
    );
    expect(f.filter((x) => x.dim === "keyword").map((x) => x.name)).toEqual(["time travel"]);
    expect(f.find((x) => x.name === "time travel")!.weight).toBe(1);
  });
});
