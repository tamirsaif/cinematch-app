import "server-only";
import { getViewer, type Viewer } from "@/server/auth/session";
import { ServiceError } from "@/server/services/errors";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { rateLimit } from "@/lib/rate-limit";

/** Mutations per signed-in user per minute. Generous for humans, stops scripts. */
const ACTIONS_PER_MINUTE = 60;

/**
 * Wrapper for server actions that need a signed-in viewer. Converts expected service
 * errors into `{ ok: false }` results and logs unexpected ones without leaking details.
 */
export async function withViewer<T>(fn: (viewer: Viewer) => Promise<T>): Promise<ActionResult<T>> {
  const viewer = await getViewer();
  if (!viewer) return fail("Please sign in first.");
  if (!rateLimit(`action:${viewer.id}`, ACTIONS_PER_MINUTE, 60_000)) {
    return fail("You're doing that a lot. Please wait a minute and try again.");
  }
  try {
    return ok(await fn(viewer));
  } catch (e) {
    if (e instanceof ServiceError) return fail(e.message);
    // redirect()/notFound() throw special errors that must propagate.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("Action failed", e);
    return fail("Something went wrong. Please try again.");
  }
}
