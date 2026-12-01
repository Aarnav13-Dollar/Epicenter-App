/** The IB total on a profile's scores, if it is a real one. Client-safe. */
export function ibPredicted(scores: Record<string, string | number> | null | undefined): number | null {
  for (const [k, v] of Object.entries(scores ?? {})) {
    if (!/\bib\b/i.test(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 24 && n <= 45) return n;
  }
  return null;
}
