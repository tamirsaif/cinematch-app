import "server-only";
import { db } from "@/server/db";
import { minimalProfileSelect, type MinimalProfile } from "@/server/access";

/**
 * User search. Private accounts DO appear (so people can find and request them), but
 * results only ever contain minimal-card fields, so nothing private leaks.
 * Username prefix matches rank first (they use the text_pattern_ops index), then
 * display-name matches.
 */
export async function searchUsers(query: string, limit = 24): Promise<MinimalProfile[]> {
  const q = query.trim().toLowerCase().replace(/^@/, "");
  if (q.length < 2) return [];
  // Escape LIKE wildcards so "%" or "_" in a query match literally.
  const safe = q.replace(/[\\%_]/g, (c) => `\\${c}`);

  const [byUsername, byName] = await Promise.all([
    db.profile.findMany({
      where: { username: { startsWith: safe } },
      select: minimalProfileSelect,
      orderBy: { username: "asc" },
      take: limit,
    }),
    db.profile.findMany({
      where: { displayName: { contains: safe, mode: "insensitive" } },
      select: minimalProfileSelect,
      orderBy: { displayName: "asc" },
      take: limit,
    }),
  ]);
  const seen = new Set<string>();
  return [...byUsername, ...byName]
    .filter((p) => !seen.has(p.id) && seen.add(p.id))
    .slice(0, limit);
}
