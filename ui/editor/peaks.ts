export type Peaks = { pps: number; peaks: number[] };

const cache = new Map<string, Promise<Peaks | null>>();

/** Fetch a peaks file once per session. */
export function loadPeaks(src: string): Promise<Peaks | null> {
  let p = cache.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? (r.json() as Promise<Peaks>) : null))
      .catch(() => null);
    cache.set(src, p);
  }
  return p;
}

/** Level 0..1 at a local time, or 0 when unknown. */
export function levelAt(data: Peaks | null | undefined, local: number): number {
  if (!data) return 0;
  const i = Math.floor(local * data.pps);
  return data.peaks[i] ?? 0;
}
