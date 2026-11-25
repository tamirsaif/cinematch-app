import "server-only";
import { requireEnv } from "@/lib/env";

const API = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * A tiny semaphore. TMDB allows roughly 40 requests/second; recommendation building can
 * fire dozens of detail requests at once, so we cap concurrency per server instance.
 */
const MAX_CONCURRENT = 8;
let active = 0;
const queue: Array<() => void> = [];

async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => queue.push(resolve));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    queue.shift()?.();
  }
}

type Params = Record<string, string | number | boolean | undefined>;

/**
 * GET a TMDB v3 endpoint. The Read Access Token is sent as a Bearer header and never
 * leaves the server. `revalidate` (seconds) uses Next's fetch cache for list endpoints;
 * pass `false` to skip it (movie details are cached in our database instead).
 */
export async function tmdbGet<T>(
  path: string,
  params: Params = {},
  revalidate: number | false = 3600,
): Promise<T> {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  if (!url.searchParams.has("language")) url.searchParams.set("language", "en-US");

  const init: RequestInit & { next?: { revalidate: number } } = {
    headers: {
      Authorization: `Bearer ${requireEnv("TMDB_READ_ACCESS_TOKEN")}`,
      Accept: "application/json",
    },
    ...(revalidate === false ? { cache: "no-store" } : { next: { revalidate } }),
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await withSlot(() => fetch(url, init));
    if (res.ok) return (await res.json()) as T;
    // Respect TMDB's rate limit: wait as long as it asks (capped), then retry once.
    if (res.status === 429 && attempt === 0) {
      const wait = Math.min(Number(res.headers.get("retry-after") ?? 1), 5) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    throw new TmdbError(`TMDB ${path} failed with ${res.status}`, res.status);
  }
  throw new TmdbError(`TMDB ${path} rate limited`, 429);
}

/** Run `fn` over `items`, letting the shared semaphore bound concurrency. */
export async function mapSettled<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = await Promise.allSettled(items.map(fn));
  return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}
