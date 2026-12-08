export const MIN_PLANET_SIZE = 16
export const MAX_PLANET_SIZE = 72
export const DEFAULT_PLANET_MIN_SIZE = 20
export const DEFAULT_PLANET_MAX_SIZE = 60

/** Clamp a CSS pixel planet size into the supported 16..72 px range. */
export function clampPlanetSize(size: number): number {
  if (!Number.isFinite(size)) return 36
  return Math.round(Math.max(MIN_PLANET_SIZE, Math.min(MAX_PLANET_SIZE, size)))
}

/**
 * Compute a planet's CSS diameter from time spent (or lessons finished until
 * time is tracked), using square-root scaling so area grows linearly with value.
 */
export function planetSizeFor(
  value: number,
  max: number,
  minSize = DEFAULT_PLANET_MIN_SIZE,
  maxSize = DEFAULT_PLANET_MAX_SIZE,
): number {
  const lo = clampPlanetSize(Math.min(minSize, maxSize))
  const hi = clampPlanetSize(Math.max(minSize, maxSize))
  if (!Number.isFinite(value) || !Number.isFinite(max) || value <= 0 || max <= 0) {
    return lo
  }
  const ratio = Math.max(0, Math.min(1, value / max))
  const scaled = lo + (hi - lo) * Math.sqrt(ratio)
  return Math.round(scaled)
}
