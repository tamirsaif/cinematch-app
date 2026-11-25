import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { searchMovies } from "@/server/tmdb/lists";
import { searchUsers } from "@/server/services/users";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Instant search for the header palette. Returns a handful of films (TMDB) and
 * CineMatch people (minimal-card fields only, so private accounts never leak).
 * Rate limited per IP because every keystroke burst can hit TMDB.
 */
const querySchema = z.string().trim().min(2).max(100);

export type SearchResponse = {
  films: {
    tmdbId: number;
    title: string;
    year: string | null;
    posterPath: string | null;
    voteAverage: number;
  }[];
  people: { username: string; displayName: string; avatarUrl: string | null; isPrivate: boolean }[];
};

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`search:${ip}`, 90, 60_000)) {
    return NextResponse.json(
      { error: "Too many searches. Try again in a minute." },
      { status: 429 },
    );
  }

  const parsed = querySchema.safeParse(request.nextUrl.searchParams.get("q") ?? "");
  if (!parsed.success) return NextResponse.json({ films: [], people: [] } satisfies SearchResponse);
  const q = parsed.data;

  const [films, people] = await Promise.all([
    searchMovies(q)
      .then((p) => p.results.slice(0, 6))
      .catch(() => []),
    searchUsers(q, 4).catch(() => []),
  ]);

  const body: SearchResponse = {
    films: films.map((m) => ({
      tmdbId: m.tmdbId,
      title: m.title,
      year: m.year,
      posterPath: m.posterPath,
      voteAverage: m.voteAverage,
    })),
    people: people.map(({ username, displayName, avatarUrl, isPrivate }) => ({
      username,
      displayName,
      avatarUrl,
      isPrivate,
    })),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, max-age=60" } });
}
