/**
 * Seeded randomness. Frame logic never calls Math.random; anything that should
 * look random is derived from a seed and a stable key, so a given time always
 * produces the same frame.
 */

/** Returns a stable float in [0, 1) for a seed and up to two integer keys. */
export function hash01(seed: number, a: number, b = 0): number {
  let h = (seed ^ 0x9e3779b9) >>> 0
  h = Math.imul(h ^ (a | 0), 0x85ebca6b) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h ^ (b | 0), 0xc2b2ae35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  h = Math.imul(h, 0x27d4eb2f) >>> 0
  h = (h ^ (h >>> 15)) >>> 0
  return h / 4294967296
}

/** Mulberry32 generator for building schedules ahead of time. */
export function createRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
