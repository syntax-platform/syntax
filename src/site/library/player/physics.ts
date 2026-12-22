// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu-framework/osu.Framework/Utils/Interpolation.cs (Lerp, Damp, DampContinuously)
// Times are in milliseconds, as in the original.

export function lerp(start: number, final: number, amount: number): number {
  return start + (final - start) * amount
}

/** Moves `current` toward `target` so that it covers half the way every `halfTime` ms, whatever the frame rate. */
export function dampContinuously(current: number, target: number, halfTime: number, elapsed: number): number {
  return lerp(current, target, 1 - 0.5 ** (elapsed / halfTime))
}
