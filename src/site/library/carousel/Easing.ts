// Converted from vendor/osu/osu-framework/osu.Framework/Graphics/Transforms/DefaultEasingFunction.cs
// (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE). Only the curves song select uses. Each is handed to the browser as a
// CSS linear() curve sampled from the same formula, so a transition or a Web Animation eases exactly as osu! does.

const elastic_const = (2 * Math.PI) / 0.3
const elastic_const2 = 0.3 / 4
const elastic_offset_quarter = 2 ** -10 * Math.sin((0.25 - elastic_const2) * elastic_const)

export const Easing = {
  In: (time: number) => time * time,
  Out: (time: number) => time * (2 - time),
  OutQuint: (time: number) => (time - 1) ** 5 + 1,
  OutElasticQuarter: (time: number) =>
    2 ** (-10 * time) * Math.sin((0.25 * time - elastic_const2) * elastic_const) + 1 - elastic_offset_quarter * time,
} as const

export type EasingName = keyof typeof Easing

function toLinear(curve: (time: number) => number, samples = 48): string {
  const points = Array.from({ length: samples + 1 }, (_, index) => {
    const time = index / samples
    return `${curve(time).toFixed(4)} ${(time * 100).toFixed(2)}%`
  })
  return `linear(${points.join(', ')})`
}

/** The curves as CSS, keyed by name. */
export const CSS_EASING: Record<EasingName, string> = {
  In: toLinear(Easing.In),
  Out: toLinear(Easing.Out),
  OutQuint: toLinear(Easing.OutQuint),
  OutElasticQuarter: toLinear(Easing.OutElasticQuarter, 96),
}

/** The curves as CSS custom properties, set once on song select's root. */
export function easingVars(): Record<string, string> {
  return {
    '--osu-in': CSS_EASING.In,
    '--osu-out': CSS_EASING.Out,
    '--osu-out-quint': CSS_EASING.OutQuint,
    '--osu-out-elastic-quarter': CSS_EASING.OutElasticQuarter,
  }
}

/**
 * Drawable.FadeTo and its .Then() chains: fades `element` from wherever it is now through each step in turn. A new
 * call replaces the running one, as a new transform on the same property does in osu!framework.
 */
export function fadeTo(
  element: HTMLElement | null,
  steps: ReadonlyArray<readonly [alpha: number, duration: number, easing: EasingName]>,
  { reduced = false, from }: { reduced?: boolean; from?: number } = {},
): void {
  if (!element || typeof element.animate !== 'function') return
  const start = from ?? Number(getComputedStyle(element).opacity)
  for (const running of element.getAnimations()) running.cancel()
  const final = steps.at(-1)![0]
  element.style.opacity = String(final)
  const total = steps.reduce((sum, [, duration]) => sum + duration, 0)
  if (reduced || total === 0) return
  let at = 0
  const keyframes: Keyframe[] = [{ opacity: start, offset: 0, easing: CSS_EASING[steps[0]![2]] }]
  steps.forEach(([alpha, duration], index) => {
    at += duration
    const next = steps[index + 1]
    keyframes.push(next ? { opacity: alpha, offset: at / total, easing: CSS_EASING[next[2]] } : { opacity: alpha, offset: 1 })
  })
  element.animate(keyframes, { duration: total })
}
