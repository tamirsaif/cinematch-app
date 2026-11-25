/**
 * Demo data: ~150 real films from TMDB and a dozen demo users with distinct, realistic
 * tastes, so recommendations, taste profiles and compatibility have something to show
 * before real users arrive.
 *
 * Run with `npm run db:seed` (needs DATABASE_URL/DIRECT_URL and TMDB_READ_ACCESS_TOKEN).
 * Safe to re-run: demo users are recreated, cached films are upserted.
 *
 * Demo users are profiles WITHOUT Supabase auth accounts: they can be viewed, followed
 * and compared with, but nobody can sign in as them. Their ids use a fixed prefix so
 * they are easy to find and delete.
 *
 * Ratings are generated, not real: each persona has genre and era preferences, and a
 * seeded random generator adds noise, so re-running gives identical data.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { storeMovieWith } from "../src/server/tmdb/store";
import type { TmdbMovieDetails, TmdbMovieSummary, TmdbPaged } from "../src/server/tmdb/types";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* optional */
  }
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});
const TOKEN = process.env.TMDB_READ_ACCESS_TOKEN;
if (!TOKEN) throw new Error("TMDB_READ_ACCESS_TOKEN is required to seed films.");

const DEMO_PREFIX = "de300000-0000-4000-8000-";
const demoId = (n: number) => DEMO_PREFIX + String(n).padStart(12, "0");

async function tmdb<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries({ language: "en-US", ...params }))
    url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
    if (res.ok) return (await res.json()) as T;
    // Retry rate limits (429) and TMDB's own temporary failures (5xx), backing off.
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      continue;
    }
    throw new Error(`TMDB ${path}: ${res.status}`);
  }
  throw new Error(`TMDB ${path}: still failing after retries`);
}

/** Deterministic PRNG (mulberry32) so seeds are reproducible. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// TMDB genre ids
const GENRE = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  scifi: 878,
  thriller: 53,
  war: 10752,
};

type Persona = {
  n: number;
  username: string;
  displayName: string;
  bio: string;
  isPrivate?: boolean;
  /** genre id → preference in [-1, 1] */
  likes: Partial<Record<number, number>>;
  /** preferred release decades → bonus */
  eras?: Partial<Record<number, number>>;
  /** rating centre (1..10) and how spread out their ratings are */
  centre: number;
  spread: number;
  /** fraction of the catalogue they've seen, biased toward liked genres */
  coverage: number;
};

const PERSONAS: Persona[] = [
  {
    n: 1,
    username: "marguerite",
    displayName: "Marguerite Okafor",
    bio: "Slow cinema, long takes, subtitles. Tarkovsky is a love language.",
    likes: {
      [GENRE.drama]: 0.9,
      [GENRE.history]: 0.5,
      [GENRE.war]: 0.4,
      [GENRE.action]: -0.6,
      [GENRE.comedy]: -0.2,
    },
    eras: { 1960: 0.5, 1970: 0.6, 1950: 0.4 },
    centre: 6,
    spread: 2.2,
    coverage: 0.45,
  },
  {
    n: 2,
    username: "theo_vance",
    displayName: "Theo Vance",
    bio: "If it has a spaceship or a time loop, I'm in.",
    likes: {
      [GENRE.scifi]: 1,
      [GENRE.thriller]: 0.4,
      [GENRE.mystery]: 0.4,
      [GENRE.romance]: -0.5,
      [GENRE.family]: -0.3,
    },
    eras: { 2010: 0.3, 1980: 0.3 },
    centre: 6.5,
    spread: 2,
    coverage: 0.5,
  },
  {
    n: 3,
    username: "ivy_nightshade",
    displayName: "Ivy Nightshade",
    bio: "Horror is the most honest genre. Fight me.",
    likes: {
      [GENRE.horror]: 1,
      [GENRE.thriller]: 0.5,
      [GENRE.mystery]: 0.4,
      [GENRE.romance]: -0.6,
      [GENRE.animation]: -0.4,
    },
    eras: { 1970: 0.4, 1980: 0.5 },
    centre: 5.5,
    spread: 2.5,
    coverage: 0.45,
  },
  {
    n: 4,
    username: "sunny_reels",
    displayName: "Sunny Park",
    bio: "Comfort watches and happy endings, unapologetically.",
    likes: {
      [GENRE.romance]: 0.9,
      [GENRE.comedy]: 0.8,
      [GENRE.family]: 0.5,
      [GENRE.animation]: 0.5,
      [GENRE.horror]: -0.9,
      [GENRE.war]: -0.5,
    },
    eras: { 2000: 0.3, 1990: 0.4 },
    centre: 7.5,
    spread: 1.6,
    coverage: 0.4,
  },
  {
    n: 5,
    username: "dex_bigscreen",
    displayName: "Dex Moreno",
    bio: "IMAX or nothing. Car chases count as character development.",
    likes: {
      [GENRE.action]: 1,
      [GENRE.adventure]: 0.8,
      [GENRE.scifi]: 0.5,
      [GENRE.drama]: -0.3,
      [GENRE.romance]: -0.4,
    },
    eras: { 2010: 0.4, 2020: 0.4 },
    centre: 7,
    spread: 1.8,
    coverage: 0.5,
  },
  {
    n: 6,
    username: "noir_ledger",
    displayName: "Ruth Calloway",
    bio: "Crime, corruption and a good double-cross.",
    likes: {
      [GENRE.crime]: 1,
      [GENRE.thriller]: 0.7,
      [GENRE.mystery]: 0.6,
      [GENRE.drama]: 0.4,
      [GENRE.family]: -0.7,
      [GENRE.animation]: -0.5,
    },
    eras: { 1970: 0.4, 1990: 0.5 },
    centre: 6,
    spread: 2.1,
    coverage: 0.45,
  },
  {
    n: 7,
    username: "pixel_and_paint",
    displayName: "Mo Haddad",
    bio: "Animator by day. Studio Ghibli by night.",
    likes: {
      [GENRE.animation]: 1,
      [GENRE.family]: 0.6,
      [GENRE.fantasy]: 0.7,
      [GENRE.adventure]: 0.4,
      [GENRE.horror]: -0.6,
      [GENRE.crime]: -0.2,
    },
    centre: 7,
    spread: 1.7,
    coverage: 0.4,
  },
  {
    n: 8,
    username: "cerebral_cass",
    displayName: "Cassandra Lee",
    bio: "Puzzle-box films and anything that needs a second watch.",
    likes: {
      [GENRE.scifi]: 0.8,
      [GENRE.mystery]: 0.9,
      [GENRE.thriller]: 0.7,
      [GENRE.drama]: 0.4,
      [GENRE.comedy]: -0.4,
      [GENRE.family]: -0.5,
    },
    eras: { 2000: 0.3, 2010: 0.4 },
    centre: 6,
    spread: 2.2,
    coverage: 0.5,
    isPrivate: true,
  },
  {
    n: 9,
    username: "the_omnivore",
    displayName: "Jules Bertrand",
    bio: "I'll watch anything once. Usually twice.",
    likes: {
      [GENRE.drama]: 0.3,
      [GENRE.comedy]: 0.3,
      [GENRE.scifi]: 0.3,
      [GENRE.crime]: 0.3,
      [GENRE.animation]: 0.2,
    },
    centre: 7,
    spread: 1.5,
    coverage: 0.7,
  },
  {
    n: 10,
    username: "harsh_critic",
    displayName: "Edmund Graves",
    bio: "Three stars is a compliment.",
    likes: {
      [GENRE.drama]: 0.7,
      [GENRE.crime]: 0.5,
      [GENRE.war]: 0.5,
      [GENRE.action]: -0.4,
      [GENRE.family]: -0.4,
    },
    eras: { 1950: 0.4, 1960: 0.4, 1970: 0.5 },
    centre: 4.5,
    spread: 2,
    coverage: 0.4,
  },
  {
    n: 11,
    username: "space_cadet",
    displayName: "Priya Raman",
    bio: "Theo's sister. Better taste than Theo.",
    likes: {
      [GENRE.scifi]: 0.9,
      [GENRE.adventure]: 0.5,
      [GENRE.drama]: 0.4,
      [GENRE.thriller]: 0.3,
      [GENRE.horror]: -0.4,
    },
    eras: { 2010: 0.3 },
    centre: 6.8,
    spread: 1.9,
    coverage: 0.45,
  },
  {
    n: 12,
    username: "midnight_matinee",
    displayName: "Lou Vasquez",
    bio: "Cult films, double features, midnight screenings.",
    likes: {
      [GENRE.horror]: 0.6,
      [GENRE.scifi]: 0.5,
      [GENRE.comedy]: 0.5,
      [GENRE.crime]: 0.4,
      [GENRE.romance]: -0.3,
    },
    eras: { 1980: 0.6, 1970: 0.4 },
    centre: 6.5,
    spread: 2.3,
    coverage: 0.45,
    isPrivate: true,
  },
];

const REVIEW_LINES = {
  high: [
    "Stayed with me for days. The final act is extraordinary.",
    "Every frame is composed like a painting. A film I'll keep returning to.",
    "Perfectly paced, and the performances are flawless.",
    "This is why I love movies.",
  ],
  mid: [
    "Some great moments, but it never quite comes together.",
    "Good, not great. The second half drags.",
    "Worth watching once, mostly for the lead performance.",
  ],
  low: [
    "I wanted to like this so much more.",
    "Style over substance, and not even much style.",
    "Couldn't connect with any of it.",
  ],
};

async function collectCatalogue(): Promise<number[]> {
  const ids = new Set<number>();
  const lists: Array<[string, Record<string, string | number>]> = [
    ["/movie/top_rated", { page: 1 }],
    ["/movie/top_rated", { page: 2 }],
    ["/movie/popular", { page: 1 }],
  ];
  for (const g of [
    GENRE.scifi,
    GENRE.horror,
    GENRE.romance,
    GENRE.animation,
    GENRE.crime,
    GENRE.action,
    GENRE.comedy,
    GENRE.mystery,
    GENRE.war,
  ]) {
    lists.push([
      "/discover/movie",
      { with_genres: g, sort_by: "vote_count.desc", page: 1, include_adult: "false" },
    ]);
  }
  for (const [path, params] of lists) {
    try {
      const page = await tmdb<TmdbPaged<TmdbMovieSummary>>(path, params);
      for (const m of page.results.slice(0, 14)) if (!m.adult) ids.add(m.id);
    } catch (e) {
      // One flaky TMDB list shouldn't stop the seed; we just get fewer films.
      console.warn(`  skipped ${path} ${JSON.stringify(params)}: ${(e as Error).message}`);
    }
  }
  return [...ids];
}

async function main() {
  console.log("Collecting films from TMDB…");
  const ids = await collectCatalogue();
  console.log(`Caching ${ids.length} films (details, credits, keywords)…`);
  let done = 0;
  for (let i = 0; i < ids.length; i += 6) {
    await Promise.all(
      ids.slice(i, i + 6).map(async (id) => {
        try {
          const details = await tmdb<TmdbMovieDetails>(`/movie/${id}`, {
            append_to_response: "credits,keywords",
          });
          await storeMovieWith(db, details);
          done++;
        } catch (e) {
          console.warn(`\n  skipped film ${id}: ${(e as Error).message}`);
        }
      }),
    );
    process.stdout.write(`\r  ${done}/${ids.length}`);
  }
  console.log();

  const films = await db.movie.findMany({
    where: { tmdbId: { in: ids } },
    select: {
      tmdbId: true,
      releaseDate: true,
      tmdbVoteAverage: true,
      genres: { select: { genreId: true } },
    },
  });

  console.log("Recreating demo users…");
  await db.profile.deleteMany({ where: { id: { in: PERSONAS.map((p) => demoId(p.n)) } } });

  for (const p of PERSONAS) {
    const rand = rng(p.n * 7919);
    const id = demoId(p.n);
    await db.profile.create({
      data: {
        id,
        username: p.username,
        displayName: p.displayName,
        bio: p.bio,
        isPrivate: p.isPrivate ?? false,
      },
    });

    const entries: { movieId: number; rating: number | null; watchedAt: Date }[] = [];
    for (const f of films) {
      const pref =
        f.genres.reduce((s, g) => s + (p.likes[g.genreId] ?? 0), 0) /
        Math.max(1, Math.sqrt(f.genres.length));
      const decade = f.releaseDate ? Math.floor(f.releaseDate.getUTCFullYear() / 10) * 10 : 0;
      const era = p.eras?.[decade] ?? 0;
      // People mostly watch what they expect to like.
      const watchChance = p.coverage * (0.55 + 0.45 * Math.tanh(pref + era));
      if (rand() > watchChance) continue;
      const quality = (f.tmdbVoteAverage - 7) * 0.6; // acclaimed films rate a bit higher
      const noise = (rand() - 0.5) * 2.2;
      const raw = p.centre + p.spread * (pref + era * 0.6) + quality + noise;
      const rating = rand() < 0.12 ? null : Math.max(1, Math.min(10, Math.round(raw)));
      const daysAgo = Math.floor(rand() * 720);
      entries.push({
        movieId: f.tmdbId,
        rating,
        watchedAt: new Date(Date.now() - daysAgo * 86_400_000),
      });
    }
    await db.watchEntry.createMany({ data: entries.map((e) => ({ userId: id, ...e })) });

    // A few reviews on the most extreme ratings.
    const reviewed = entries
      .filter((e) => e.rating !== null && (e.rating >= 9 || e.rating <= 3) && rand() < 0.35)
      .slice(0, 8);
    for (const e of reviewed) {
      const bucket =
        e.rating! >= 9 ? REVIEW_LINES.high : e.rating! <= 3 ? REVIEW_LINES.low : REVIEW_LINES.mid;
      await db.review.create({
        data: {
          userId: id,
          movieId: e.movieId,
          body: bucket[Math.floor(rand() * bucket.length)],
          createdAt: e.watchedAt,
        },
      });
    }

    // Favourites: their four highest-rated films.
    const favs = [...entries]
      .filter((e) => e.rating)
      .sort((a, b) => b.rating! - a.rating!)
      .slice(0, 4);
    await db.favoriteMovie.createMany({
      data: favs.map((f, position) => ({ userId: id, movieId: f.movieId, position })),
    });

    // Watchlist: a handful of unseen films from liked genres.
    const seen = new Set(entries.map((e) => e.movieId));
    const unseen = films
      .filter((f) => !seen.has(f.tmdbId) && f.genres.some((g) => (p.likes[g.genreId] ?? 0) > 0.4))
      .slice(0, 6);
    await db.watchlistItem.createMany({
      data: unseen.map((f) => ({ userId: id, movieId: f.tmdbId })),
    });

    console.log(`  @${p.username}: ${entries.length} films, ${reviewed.length} reviews`);
  }

  // Follows: a small social graph, including pending requests to the private accounts.
  const f = (a: number, b: number, status: "ACCEPTED" | "PENDING" = "ACCEPTED") => ({
    followerId: demoId(a),
    followingId: demoId(b),
    status,
  });
  await db.follow.createMany({
    data: [
      f(2, 11),
      f(11, 2),
      f(2, 8),
      f(8, 2),
      f(3, 12),
      f(12, 3),
      f(1, 10),
      f(10, 1),
      f(6, 10),
      f(9, 1),
      f(9, 2),
      f(9, 3),
      f(9, 4),
      f(4, 7),
      f(7, 4),
      f(5, 2),
      f(5, 8, "PENDING"),
      f(4, 12, "PENDING"),
    ],
  });
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
