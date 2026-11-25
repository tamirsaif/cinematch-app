/** Small numeric helpers shared by the algorithms. */

export type SparseVector = Map<string, number>;

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/**
 * Cosine similarity of two sparse vectors, in [-1, 1]. 1 = pointing the same way,
 * 0 = unrelated, -1 = opposite. Returns null if either vector is all zeros, because
 * "no data" is not the same as "unrelated".
 */
export function cosine(a: SparseVector, b: SparseVector): number | null {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [k, v] of a) {
    na += v * v;
    const w = b.get(k);
    if (w !== undefined) dot += v * w;
  }
  for (const v of b.values()) nb += v * v;
  if (na === 0 || nb === 0) return null;
  return clamp(dot / Math.sqrt(na * nb), -1, 1);
}

/** Map a similarity in [-1, 1] to [0, 1]. */
export function toUnit(sim: number): number {
  return (sim + 1) / 2;
}

/** Keep only the entries whose key starts with `prefix`. */
export function slice(v: SparseVector, prefix: string): SparseVector {
  const out: SparseVector = new Map();
  for (const [k, x] of v) if (k.startsWith(prefix)) out.set(k, x);
  return out;
}

export function round(x: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
