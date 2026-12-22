/** Decides when the camera is held still. Feed it one "how much changed since the last look" number (0..1) per look. */
export type Steady = { feed: (diff: number, now: number) => boolean; reset: () => void };
export function steadyWatcher(opts: { still?: number; move?: number; holdMs?: number } = {}): Steady {
  const still = opts.still ?? 0.02, move = opts.move ?? 0.06, hold = opts.holdMs ?? 1200;
  let since = 0, armed = true;
  return {
    reset() { since = 0; armed = false; },
    feed(diff, now) {
      if (diff > move) { armed = true; since = 0; return false; }   // the phone or the paper moved
      if (diff > still) { since = 0; return false; }
      if (!armed) return false;                                       // wait for movement after a snap, so one page is not snapped twice
      if (!since) since = now;
      if (now - since >= hold) { since = 0; armed = false; return true; }
      return false;
    },
  };
}
/** Average difference of two small grey pictures, 0 (same) to 1 (opposite). */
export function frameDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let s = 0, n = 0; for (let i = 0; i < a.length && i < b.length; i += 4) { s += Math.abs(a[i] - b[i]); n++; } return n ? s / n / 255 : 0;
}
