import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { pruneUnusedMovies } from "@/server/tmdb/cache";

/**
 * Health check. Also called once a day by Vercel Cron (vercel.json), which keeps the
 * free Supabase project from pausing and prunes TMDB cache rows nobody uses
 * (TMDB's terms cap caching at 6 months).
 */
export async function GET(request: NextRequest) {
  try {
    await db.$queryRaw`SELECT 1`;
    // Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when CRON_SECRET is set.
    const isCron =
      !!process.env.CRON_SECRET &&
      request.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
    const pruned = isCron ? await pruneUnusedMovies() : undefined;
    return NextResponse.json({ ok: true, pruned });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
