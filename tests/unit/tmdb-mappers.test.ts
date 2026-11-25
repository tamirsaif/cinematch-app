import { describe, expect, it } from "vitest";
import { CAST_LIMIT, isListable, mapCredits, mapSummary, parseDate } from "@/server/tmdb/mappers";
import type { TmdbMovieDetails } from "@/server/tmdb/types";

const base: TmdbMovieDetails = {
  id: 1,
  title: "Film",
  poster_path: "/p.jpg",
  backdrop_path: null,
  runtime: 100,
  genres: [],
};

describe("TMDB mappers", () => {
  it("parses only well-formed dates", () => {
    expect(parseDate("2010-07-16")?.toISOString()).toBe("2010-07-16T00:00:00.000Z");
    expect(parseDate("")).toBeNull();
    expect(parseDate("2010")).toBeNull();
  });

  it("keeps directors and the top-billed cast, deduplicated", () => {
    const cast = Array.from({ length: 30 }, (_, i) => ({
      id: 100 + i,
      name: `Actor ${i}`,
      order: 29 - i, // reversed on purpose
      profile_path: null,
    }));
    const credits = mapCredits({
      ...base,
      credits: {
        cast: [...cast, cast[0]],
        crew: [
          { id: 7, name: "Dir", job: "Director", department: "Directing", profile_path: null },
          { id: 7, name: "Dir", job: "Director", department: "Directing", profile_path: null },
          { id: 8, name: "Writer", job: "Screenplay", department: "Writing", profile_path: null },
        ],
      },
    });
    const directors = credits.filter((c) => c.role === "DIRECTOR");
    const actors = credits.filter((c) => c.role === "CAST");
    expect(directors.map((d) => d.personId)).toEqual([7]);
    expect(actors).toHaveLength(CAST_LIMIT);
    expect(actors[0].castOrder).toBe(0);
  });

  it("maps summaries and filters junk", () => {
    const m = mapSummary({
      id: 5,
      title: "X",
      release_date: "1999-01-01",
      poster_path: null,
      backdrop_path: null,
    });
    expect(m.year).toBe("1999");
    expect(
      isListable({ id: 5, title: "X", poster_path: null, backdrop_path: null, vote_count: 1 }),
    ).toBe(false);
    expect(
      isListable({ id: 5, title: "X", poster_path: "/a", backdrop_path: null, adult: true }),
    ).toBe(false);
  });
});
