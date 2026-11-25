import { z } from "zod";

/**
 * Discover filters live in the URL (?genre=18&from=1990&to=1999&sort=...), so filtered
 * views are shareable and work without JavaScript. Parsed leniently: bad values are
 * dropped rather than causing errors.
 */
const year = z.coerce.number().int().min(1888).max(2100);

export const SORTS = {
  popular: { label: "Most popular", tmdb: "popularity.desc" },
  rated: { label: "Highest rated", tmdb: "vote_average.desc" },
  newest: { label: "Newest", tmdb: "primary_release_date.desc" },
} as const;
export type SortKey = keyof typeof SORTS;

export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940];

export function parseDiscoverParams(sp: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]);
  const genres = (Array.isArray(sp.genre) ? sp.genre : sp.genre ? [sp.genre] : [])
    .map((g) => Number(g))
    .filter((g) => Number.isInteger(g) && g > 0)
    .slice(0, 3);
  const from = year.safeParse(one("from"));
  const to = year.safeParse(one("to"));
  const sortRaw = one("sort");
  const sort: SortKey = sortRaw && sortRaw in SORTS ? (sortRaw as SortKey) : "popular";
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .catch(1)
    .parse(one("page") ?? 1);
  return {
    genres,
    yearFrom: from.success ? from.data : undefined,
    yearTo: to.success ? to.data : undefined,
    sort,
    page,
  };
}

export type DiscoverParams = ReturnType<typeof parseDiscoverParams>;

export function discoverHref(p: Partial<DiscoverParams>) {
  const q = new URLSearchParams();
  for (const g of p.genres ?? []) q.append("genre", String(g));
  if (p.yearFrom) q.set("from", String(p.yearFrom));
  if (p.yearTo) q.set("to", String(p.yearTo));
  if (p.sort && p.sort !== "popular") q.set("sort", p.sort);
  if (p.page && p.page > 1) q.set("page", String(p.page));
  const s = q.toString();
  return s ? `/discover?${s}` : "/discover";
}
