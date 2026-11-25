import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/server/db";
import { trendingMovies } from "@/server/tmdb/lists";
import { buildTasteProfile, summarizeTaste } from "@/algorithms/taste";
import { describeReason, recommend } from "@/algorithms/recommend";
import { computeCompatibility } from "@/algorithms/compatibility";
import { featureInclude, loadDiary, toMovieFeatures } from "./taste";

/**
 * Live examples for the landing page, computed from the PUBLIC demo users with the real
 * algorithms, so the marketing shows exactly what the product does.
 *
 * Privacy: only profiles with isPrivate = false are ever used here. Everything runs on
 * cached database rows (no TMDB calls except the trending wall), and the result is cached
 * for an hour, so the landing page stays fast.
 */
const PORTRAIT_USER = "theo_vance";
const MATCH_PAIR = ["theo_vance", "space_cadet"] as const;

async function publicProfile(username: string) {
  return db.profile.findFirst({
    where: { username, isPrivate: false },
    select: { id: true, username: true, displayName: true, avatarUrl: true },
  });
}

async function buildShowcase() {
  const [owner, other] = await Promise.all(MATCH_PAIR.map(publicProfile));
  const portraitOwner =
    owner?.username === PORTRAIT_USER ? owner : await publicProfile(PORTRAIT_USER);
  if (!portraitOwner) return null;

  const diary = await loadDiary(portraitOwner.id);
  if (diary.length < 5) return null;
  const profile = buildTasteProfile(diary);
  const summary = summarizeTaste(profile, diary);

  // Recommendations from films already in our cache (no TMDB calls).
  const seen = new Set(diary.map((d) => d.movie.id));
  const candidates = await db.movie.findMany({
    where: { tmdbId: { notIn: [...seen] }, posterPath: { not: null } },
    include: featureInclude,
    take: 400,
  });
  const recs = recommend({
    profile,
    seeds: diary.map((d) => ({ movie: d.movie, signal: profile.signals.get(d.movie.id) ?? 0 })),
    exclude: seen,
    candidates: candidates.map(toMovieFeatures),
    limit: 3,
  });
  const recMovies = new Map(candidates.map((c) => [c.tmdbId, c]));

  let match = null;
  if (owner && other) {
    const toUser = async (id: string) => {
      const d = await loadDiary(id);
      const fav = await db.favoritePerson.findMany({
        where: { userId: id },
        select: { person: { select: { tmdbId: true, name: true } } },
      });
      return {
        diary: d,
        user: {
          profile: buildTasteProfile(d),
          ratings: new Map(
            d.flatMap((x) =>
              x.rating === null ? [] : [[x.movie.id, x.rating] as [number, number]],
            ),
          ),
          favoritePeople: fav.map((f) => ({ id: f.person.tmdbId, name: f.person.name })),
        },
      };
    };
    const [a, b] = await Promise.all([toUser(owner.id), toUser(other.id)]);
    const titles = new Map([...a.diary, ...b.diary].map((x) => [x.movie.id, x.movie.title]));
    const result = computeCompatibility(a.user, b.user, titles);
    if (result.status === "ok") {
      match = {
        a: owner,
        b: other,
        score: result.score,
        range: result.range,
        confidenceLabel: result.confidenceLabel,
        sharedCount: result.sharedCount,
        // The sentences are written to the viewer ("You love…"); on the landing page
        // neither person is the reader, so name them instead.
        similarities: result.similarities
          .slice(0, 2)
          .map((t) => t.replace(/^You both love/, "Both love")),
        differences: result.differences
          .slice(0, 1)
          .map((t) => thirdPerson(t, owner.displayName, other.displayName)),
      };
    }
  }

  return {
    portrait: {
      user: portraitOwner,
      headline: summary.headline,
      traits: summary.traits.slice(0, 3),
      genres: [...summary.top.genre.slice(0, 4), ...summary.dislikes.slice(0, 2)]
        .sort((x, y) => y.affinity - x.affinity)
        .map((g) => ({ label: g.name, value: g.affinity })),
      films: diary.length,
    },
    recommendations: recs.flatMap((r) => {
      const m = recMovies.get(r.movieId);
      if (!m) return [];
      return [
        {
          tmdbId: m.tmdbId,
          title: m.title,
          year: m.releaseDate ? String(new Date(m.releaseDate).getUTCFullYear()) : null,
          posterPath: m.posterPath,
          reasons: r.reasons.slice(0, 2).map(describeReason),
        },
      ];
    }),
    match,
  };
}

function firstName(name: string) {
  return name.split(" ")[0];
}

/** "You love X; they're less keen" → "Theo loves X; Priya is less keen". */
function thirdPerson(text: string, a: string, b: string) {
  const youLove = text.match(/^You love (.+); they're less keen$/);
  if (youLove) return `${firstName(a)} loves ${youLove[1]}; ${firstName(b)} is less keen`;
  const theyLove = text.match(/^They love (.+); you're less keen$/);
  if (theyLove) return `${firstName(b)} loves ${theyLove[1]}; ${firstName(a)} is less keen`;
  return text;
}

export const getShowcase = unstable_cache(
  async () => {
    try {
      return await buildShowcase();
    } catch (e) {
      console.error("showcase failed", e);
      return null;
    }
  },
  ["landing-showcase-v2"],
  { revalidate: 3600 },
);

/** Posters for the landing page wall: this week's trending films, de-duplicated. */
export async function getPosterWall(): Promise<
  { tmdbId: number; title: string; posterPath: string }[]
> {
  try {
    const [week, day] = await Promise.all([trendingMovies("week"), trendingMovies("day")]);
    const seen = new Set<number>();
    return [...week, ...day].flatMap((m) =>
      m.posterPath && !seen.has(m.tmdbId) && seen.add(m.tmdbId)
        ? [{ tmdbId: m.tmdbId, title: m.title, posterPath: m.posterPath }]
        : [],
    );
  } catch {
    // TMDB down: fall back to posters we already have cached.
    const rows = await db.movie.findMany({
      where: { posterPath: { not: null } },
      orderBy: { tmdbPopularity: "desc" },
      take: 30,
      select: { tmdbId: true, title: true, posterPath: true },
    });
    return rows.map((r) => ({ tmdbId: r.tmdbId, title: r.title, posterPath: r.posterPath! }));
  }
}
