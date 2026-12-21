/**
 * Deterministic serializable Mulberry32 PRNG.
 * Every random draw mutates `holder.rngState`, so the entire game can be
 * persisted as JSON and replayed identically from `seed + actionLog`.
 */
export interface RngHolder {
  rngState: number;
}

export function nextFloat(holder: RngHolder): number {
  let t = (holder.rngState = (holder.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(holder: RngHolder, maxExclusive: number): number {
  return Math.floor(nextFloat(holder) * maxExclusive);
}

export function shuffle<T>(holder: RngHolder, items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = nextInt(holder, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function pickOne<T>(holder: RngHolder, items: readonly T[]): T {
  return items[nextInt(holder, items.length)];
}

export function coinFlip(holder: RngHolder): boolean {
  return nextFloat(holder) < 0.5;
}
