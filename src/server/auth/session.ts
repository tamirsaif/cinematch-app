import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { createSupabaseServerClient } from "@/server/supabase/server";
import { publicEnv } from "@/lib/env";

export type SessionUser = { id: string; email: string | null };

/** The viewer as the rest of the app sees them: a signed-in user with a profile. */
export type Viewer = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isPrivate: boolean;
};

/**
 * Who is signed in, verified with Supabase. `cache` dedupes calls within one request,
 * so many components can ask without extra network round trips.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Reading cookies first marks the route as dynamic even before Supabase is configured.
  await cookies();
  if (!publicEnv.supabaseUrl) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

/**
 * The signed-in viewer with their profile, or null when signed out.
 * `needsOnboarding` means signed in but no profile yet (they must choose a username).
 */
export const getViewerState = cache(async () => {
  const user = await getSessionUser();
  if (!user) return { user: null, viewer: null, needsOnboarding: false } as const;
  const profile = await db.profile.findUnique({
    where: { id: user.id },
    select: { id: true, username: true, displayName: true, avatarUrl: true, isPrivate: true },
  });
  return { user, viewer: profile as Viewer | null, needsOnboarding: !profile } as const;
});

export async function getViewer(): Promise<Viewer | null> {
  return (await getViewerState()).viewer;
}

/** For pages and actions that need a signed-in user with a profile. */
export async function requireViewer(next?: string): Promise<Viewer> {
  const { user, viewer } = await getViewerState();
  if (!user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (!viewer) redirect("/onboarding");
  return viewer;
}
