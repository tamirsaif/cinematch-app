"use client";

/**
 * Custom next/image loader. TMDB's CDN already serves every image in a set of fixed
 * widths, so instead of routing each poster through Vercel's image optimiser (slower on
 * first view, and capped on the free plan) we ask TMDB directly for the smallest size
 * that covers the width the browser needs.
 *
 * TMDB sizes: https://developer.themoviedb.org/docs/image-basics
 */
const POSTER = [92, 154, 185, 342, 500, 780];
const BACKDROP = [300, 780, 1280];
const PROFILE = [45, 185];

const TMDB = /^https:\/\/image\.tmdb\.org\/t\/p\/(w\d+|h\d+|original)(\/.+)$/;

export function pickTmdbSize(currentSize: string, width: number): string {
  if (currentSize === "original" || currentSize.startsWith("w1280")) {
    const w = BACKDROP.find((s) => s >= width);
    return w ? `w${w}` : "original";
  }
  if (currentSize.startsWith("h")) {
    // Headshots requested by height (h632): w185 covers small cards, h632 the rest.
    return width <= 185 ? "w185" : "h632";
  }
  const n = Number(currentSize.slice(1));
  const set = n === 45 ? PROFILE : n === 300 ? BACKDROP : POSTER;
  const w = set.find((s) => s >= width);
  return w ? `w${w}` : set === POSTER ? "original" : `w${set[set.length - 1]}`;
}

export default function imageLoader({
  src,
  width,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  const m = src.match(TMDB);
  if (m) return `https://image.tmdb.org/t/p/${pickTmdbSize(m[1], width)}${m[2]}`;
  // Anything else (uploaded avatars) is already small; pass it through.
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
