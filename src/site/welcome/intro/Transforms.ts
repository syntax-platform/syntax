// Converted from osu-framework (MIT, see LICENCE here):
//   vendor/osu/osu-framework/osu.Framework/Graphics/Transforms/DefaultEasingFunction.cs: the easing curves the intros use
//   vendor/osu/osu-framework/osu.Framework/Graphics/TransformableExtensions.cs and Transforms/TransformSequence.cs: how a
//   transform takes over a value from the one before it
// Changes: only the curves the intros use. A Transformable value is a list of timed transforms, read at a time.

export enum Easing {
  None,
  Out,
  InQuad,
  OutQuad,
  InCubic,
  InQuint,
  OutQuint,
}

/** DefaultEasingFunction.ApplyEasing */
export function applyEasing(easing: Easing, time: number): number {
  switch (easing) {
    default:
      return time
    case Easing.InQuad:
      return time * time
    case Easing.Out:
    case Easing.OutQuad:
      return time * (2 - time)
    case Easing.InCubic:
      return time * time * time
    case Easing.InQuint:
      return time * time * time * time * time
    case Easing.OutQuint:
      return --time * time * time * time * time + 1
  }
}

interface Transform {
  startTime: number
  duration: number
  startValue: number
  endValue: number
  easing: Easing
}

/**
 * One value of a drawable (alpha, scale, spacing, progress) with the transforms put on it. As in osu-framework, a
 * transform starts from whatever the value is when it begins, and takes over from any earlier transform from then on.
 * Transforms must be added in order of start time, as the intros' sequences do.
 */
export class Transformable {
  private readonly transforms: Transform[] = []

  constructor(private readonly initial: number) {}

  /** TransformTo(value, duration, easing), starting at `startTime`. */
  to(startTime: number, endValue: number, duration = 0, easing = Easing.None): this {
    this.transforms.push({ startTime, duration, startValue: this.at(startTime), endValue, easing })
    return this
  }

  at(time: number): number {
    let current: Transform | undefined
    for (const transform of this.transforms) {
      if (transform.startTime > time) break
      current = transform
    }
    if (!current) return this.initial
    if (current.duration <= 0 || time >= current.startTime + current.duration) return current.endValue
    const progress = applyEasing(current.easing, (time - current.startTime) / current.duration)
    return current.startValue + (current.endValue - current.startValue) * progress
  }
}
