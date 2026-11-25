import { describe, expect, it } from "vitest";
import { buildTasteProfile } from "@/algorithms/taste";
import {
  computeCompatibility,
  confidenceOf,
  shrink,
  type CompatUser,
} from "@/algorithms/compatibility";
import type { DiaryItem } from "@/algorithms/types";
import { G, P, film, rated, sciFiFan } from "./algo-fixtures";

function user(diary: DiaryItem[], favoritePeople: { id: number; name: string }[] = []): CompatUser {
  return {
    profile: buildTasteProfile(diary),
    ratings: new Map(
      diary.flatMap((d) => (d.rating === null ? [] : [[d.movie.id, d.rating] as [number, number]])),
    ),
    favoritePeople,
  };
}
const titles = (...diaries: DiaryItem[][]) =>
  new Map(diaries.flat().map((d) => [d.movie.id, d.movie.title]));

const base = sciFiFan();
/** The same films rated the opposite way around the mean. */
const opposite = base.map((d) => rated(d.movie, 11 - d.rating!));
/** Twelve extra shared films so confidence can rise. */
const extra = Array.from({ length: 12 }, (_, i) =>
  film({
    id: 500 + i,
    title: `Extra ${i}`,
    genres: i % 2 ? [G.scifi] : [G.comedy],
    directors: [P.nolan],
  }),
);

describe("compatibility", () => {
  it("identical users score high, with every component near 1", () => {
    const d = [...base, ...extra.map((m) => rated(m, m.genres[0] === G.scifi ? 8 : 3))];
    const r = computeCompatibility(user(d), user(d), titles(d));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.raw).toBeCloseTo(1, 2);
    expect(r.score).toBeGreaterThan(0.85);
    expect(r.splitFilms).toEqual([]);
    expect(r.similarities[0]).toMatch(/You both love/);
  });

  it("opposite users score low and the differences say so", () => {
    const r = computeCompatibility(user(base), user(opposite), titles(base));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.raw).toBeLessThan(0.3);
    expect(r.score).toBeLessThan(0.4);
    expect(r.differences.length).toBeGreaterThan(0);
    expect(r.splitFilms[0].title).toMatch(/Knocked Up|This Is 40|Arrival|Blade Runner/);
  });

  it("a harsh and a generous rater who rank films the same way agree", () => {
    const generous = base.map((d) => rated(d.movie, Math.min(10, d.rating! + 2)));
    const r = computeCompatibility(user(base), user(generous), titles(base));
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.components.find((c) => c.key === "ratings")!.score).toBeGreaterThan(0.95);
  });

  it("refuses to score with too little data", () => {
    const one = [rated(film({ genres: [G.scifi] }), 9)];
    expect(computeCompatibility(user(one), user(base), titles(base)).status).toBe("insufficient");
  });

  it("refuses with no shared films unless both have deep histories", () => {
    const other = Array.from({ length: 8 }, (_, i) =>
      rated(film({ id: 900 + i, genres: [G.scifi] }), 8),
    );
    const r = computeCompatibility(user(base), user(other), titles(base, other));
    expect(r.status).toBe("insufficient");
  });

  it("shared favourite people count", () => {
    const r = computeCompatibility(
      user(base, [P.villeneuve]),
      user(base, [P.villeneuve]),
      titles(base),
    );
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.components.find((c) => c.key === "people")!.explanation).toMatch(/Villeneuve/);
  });
});

describe("confidence", () => {
  it("grows with shared films and never reaches 1", () => {
    expect(confidenceOf(0, 5)).toBeLessThan(confidenceOf(5, 5));
    expect(confidenceOf(5, 50)).toBeLessThan(confidenceOf(50, 50));
    expect(confidenceOf(10_000, 10_000)).toBeLessThan(1);
  });
  it("shrinks uncertain scores toward 50% and widens their range", () => {
    const low = shrink(0.95, 0.2);
    const high = shrink(0.95, 0.9);
    expect(low.score).toBeLessThan(high.score);
    expect(low.range[1] - low.range[0]).toBeGreaterThan(high.range[1] - high.range[0]);
    expect(shrink(0.5, 0.1).score).toBe(0.5);
  });
});
