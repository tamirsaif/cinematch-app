import type { DiaryItem, MovieFeatures } from "@/algorithms/types";

export const G = {
  scifi: { id: 878, name: "Science Fiction" },
  drama: { id: 18, name: "Drama" },
  horror: { id: 27, name: "Horror" },
  comedy: { id: 35, name: "Comedy" },
  thriller: { id: 53, name: "Thriller" },
  mystery: { id: 9648, name: "Mystery" },
};
export const P = {
  villeneuve: { id: 137427, name: "Denis Villeneuve" },
  nolan: { id: 525, name: "Christopher Nolan" },
  apatow: { id: 41039, name: "Judd Apatow" },
  carpenter: { id: 11770, name: "John Carpenter" },
  adams: { id: 9273, name: "Amy Adams" },
  rudd: { id: 22226, name: "Paul Rudd" },
};
export const K = {
  timeTravel: { id: 4379, name: "time travel" },
  aliens: { id: 9951, name: "alien" },
  dystopia: { id: 4565, name: "dystopia" },
  slasher: { id: 12339, name: "slasher" },
};

let nextId = 1;
export function film(p: Partial<MovieFeatures> & { title?: string }): MovieFeatures {
  const id = p.id ?? nextId++;
  return {
    id,
    title: p.title ?? `Film ${id}`,
    year: p.year ?? 2015,
    runtime: p.runtime ?? 120,
    genres: p.genres ?? [],
    keywords: p.keywords ?? [],
    directors: p.directors ?? [],
    cast: p.cast ?? [],
    popularity: p.popularity ?? 10,
    voteAverage: p.voteAverage ?? 7,
    voteCount: p.voteCount ?? 1000,
  };
}

export const rated = (movie: MovieFeatures, rating: number | null): DiaryItem => ({
  movie,
  rating,
});

/** A sci-fi lover who dislikes comedy, a harsh rater (mean ≈ 5). */
export function sciFiFan(): DiaryItem[] {
  return [
    rated(
      film({
        id: 101,
        title: "Arrival",
        genres: [G.scifi, G.drama],
        directors: [P.villeneuve],
        cast: [{ ...P.adams, order: 0 }],
        keywords: [K.aliens],
        year: 2016,
      }),
      8,
    ),
    rated(
      film({
        id: 102,
        title: "Blade Runner 2049",
        genres: [G.scifi, G.drama],
        directors: [P.villeneuve],
        keywords: [K.dystopia],
        year: 2017,
      }),
      8,
    ),
    rated(
      film({
        id: 103,
        title: "Interstellar",
        genres: [G.scifi, G.drama],
        directors: [P.nolan],
        keywords: [K.timeTravel],
        year: 2014,
      }),
      7,
    ),
    rated(
      film({
        id: 104,
        title: "Tenet",
        genres: [G.scifi, G.thriller],
        directors: [P.nolan],
        keywords: [K.timeTravel],
        year: 2020,
      }),
      6,
    ),
    rated(
      film({
        id: 105,
        title: "Knocked Up",
        genres: [G.comedy],
        directors: [P.apatow],
        cast: [{ ...P.rudd, order: 1 }],
        year: 2007,
      }),
      2,
    ),
    rated(
      film({
        id: 106,
        title: "This Is 40",
        genres: [G.comedy],
        directors: [P.apatow],
        cast: [{ ...P.rudd, order: 0 }],
        year: 2012,
      }),
      2,
    ),
    rated(
      film({
        id: 107,
        title: "Halloween",
        genres: [G.horror],
        directors: [P.carpenter],
        keywords: [K.slasher],
        year: 1978,
      }),
      4,
    ),
  ];
}
