/**
 * Fixed-window rate limiter kept in memory. Good enough to stop a runaway client or a
 * script hammering server actions. Limitation (documented): on Vercel each serverless
 * instance has its own memory, so the effective limit is per instance. A shared store
 * (e.g. Upstash Redis) would make it global; not needed at portfolio scale.
 */
const windows = new Map<string, { start: number; count: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    if (windows.size > 10_000) {
      // Drop expired windows so memory can't grow without bound.
      for (const [k, v] of windows) if (now - v.start >= windowMs) windows.delete(k);
    }
    return true;
  }
  w.count++;
  return w.count <= limit;
}
