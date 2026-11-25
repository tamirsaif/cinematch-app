import "server-only";
import { notFound } from "next/navigation";
import { getViewer } from "@/server/auth/session";
import { loadProfile } from "@/server/services/profile-view";
import type { ProfileAccess } from "@/server/access";

/**
 * Pages render in parallel with their layout, so each profile tab checks access itself
 * before loading anything (the services check again; this just avoids wasted work).
 * Returns null when the tab must render nothing.
 */
export async function tabContext(username: string, need: keyof ProfileAccess = "canViewFull") {
  const viewer = await getViewer();
  const loaded = await loadProfile(username, viewer?.id ?? null);
  if (!loaded) notFound();
  if (!loaded.access[need]) return null;
  return { viewer, ...loaded };
}
