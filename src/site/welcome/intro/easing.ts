// Ported from osu-framework osu.Framework/Graphics/Transforms/DefaultEasingFunction.cs (MIT, see LICENCE here).
// Only the curves the welcome intro uses. `time` runs from 0 to 1.

/** Easing.None */
export const easeNone = (time: number): number => time

/** Easing.Out and Easing.OutQuad */
export const easeOut = (time: number): number => time * (2 - time)

/** Easing.OutQuint */
export const easeOutQuint = (time: number): number => {
  const t = time - 1
  return t * t * t * t * t + 1
}

/** Easing.InCubic */
export const easeInCubic = (time: number): number => time * time * time

/** How far a transform of `duration` ms that started at `start` has got at `now`, eased. */
export function progress(now: number, start: number, duration: number, ease: (time: number) => number): number {
  if (duration <= 0 || now >= start + duration) return 1
  if (now <= start) return 0
  return ease((now - start) / duration)
}
