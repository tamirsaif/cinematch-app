import Link from "next/link";
import { getViewer } from "@/server/auth/session";
import { getCompatibility } from "@/server/services/compatibility";
import { ServiceError } from "@/server/services/errors";

const pct = (x: number) => Math.round(x * 100);

/**
 * Compact compatibility score in the profile header: percentage + confidence band, or
 * "not enough data". The layout only renders this when the access policy allows it, and
 * getCompatibility checks again before loading anything.
 */
export async function CompatibilityBadge({ username }: { username: string }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  let result;
  try {
    result = await getCompatibility(viewer.id, username);
  } catch (e) {
    if (e instanceof ServiceError) return null;
    throw e;
  }

  return (
    <Link
      href={`/u/${username}/compatibility`}
      className="group block min-w-56 rounded-card border border-line bg-surface/70 px-4 py-3 transition-colors hover:border-accent/50"
    >
      <p className="eyebrow">Taste match</p>
      {result.status === "ok" ? (
        <>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-display-md leading-none text-accent-strong tabular-nums">
              {pct(result.score)}%
            </span>
          </p>
          <p className="mt-1 text-xs text-muted">
            <span className="capitalize">{result.confidenceLabel}</span> confidence ·{" "}
            {pct(result.range[0])}–{pct(result.range[1])}
          </p>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">Not enough shared films yet</p>
      )}
      <span className="mt-1 block text-xs text-subtle group-hover:text-ink">Why? →</span>
    </Link>
  );
}
