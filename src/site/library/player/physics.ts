// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu-framework/osu.Framework/Utils/Interpolation.cs (Lerp, Damp, DampContinuously)
//   vendor/osu/osu-framework/osu.Framework/Graphics/Containers/ScrollContainer.cs (updatePosition, OnScroll, OnDrag,
//   OnDragEnd, the DistanceDecay constants and ClampExtension)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (offsetX)
// Times are in milliseconds and distances in pixels, as in the originals.

export function lerp(start: number, final: number, amount: number): number {
  return start + (final - start) * amount
}

/** Moves `current` toward `target` so that it covers half the way every `halfTime` ms, whatever the frame rate. */
export function dampContinuously(current: number, target: number, halfTime: number, elapsed: number): number {
  return lerp(current, target, 1 - 0.5 ** (elapsed / halfTime))
}

/** How far a wheel notch scrolls (ScrollContainer.ScrollDistance). */
export const SCROLL_DISTANCE = 80
/** How quickly the list catches up with where it was sent, per ms (ScrollContainer's DistanceDecay*). */
export const DECAY_DRAG = 0.0035
export const DECAY_SCROLL = 0.01
/** osu! has 0.05, for a trackpad read on every frame. A browser's wheel events come unevenly, and at that rate the list
 *  stops between two of them; this is slow enough to flow from one into the next. */
export const DECAY_PRECISE = 0.018
export const DECAY_JUMP = 0.01
/** Slower than a jump, in step with the courses coming out of their section. */
export const DECAY_REVEAL = 0.0065
/** How far past either end the list can be stretched, however hard it is thrown. */
export const MOST_STRETCH = 210
/** How far past an end a turn of the wheel may aim, which is what gives the list its speed as it reaches the end. */
export const CLAMP_EXTENSION = 260
/** How firmly an end pulls the list back, per ms. */
const PULL = 0.0105
/** The speed that stretches the list exactly as far as it goes. */
const MOST_SPEED = MOST_STRETCH * PULL * Math.E

export interface ScrollState {
  current: number
  target: number
  decay: number
  dragging: boolean
  /** px per ms, while an end pulls the list back. */
  velocity?: number
}

export function clampScroll(position: number, extent: number, extension = 0): number {
  return Math.max(Math.min(position, extent + extension), 0 - extension)
}

/** Sends the list to `value`, eased at `decay` (ScrollContainer.scrollTo). */
export function scrollTo(
  state: ScrollState,
  value: number,
  extent: number,
  decay = DECAY_JUMP,
  extension = CLAMP_EXTENSION,
): void {
  state.target = clampScroll(value, extent, extension)
  state.decay = decay
}

const slowed = (velocity: number) => Math.max(-MOST_SPEED, Math.min(velocity, MOST_SPEED))

/**
 * One frame. Inside the list this is ScrollContainer.updatePosition. Past an end it is a spring that never swings back
 * over the end, and it starts from the speed the list arrived with, so the stretch and the return are one movement.
 * (osu! pulls its target back instead, which changes speed at the edge; with a browser's uneven wheel events that shows.)
 * Returns whether the list is still moving.
 */
export function stepScroll(state: ScrollState, extent: number, elapsed: number): boolean {
  const edge = clampScroll(state.current, extent)
  // Sent somewhere inside the list, it simply goes there.
  const sentInside = state.target === clampScroll(state.target, extent, -0.01)
  if (!state.dragging && state.current !== edge && !sentInside) {
    const from = state.current - edge
    const speed = state.velocity ?? 0
    const rate = speed + PULL * from
    const left = Math.exp(-PULL * elapsed)
    const past = (from + rate * elapsed) * left
    const velocity = (speed - PULL * rate * elapsed) * left
    const settled = Math.sign(past) !== Math.sign(from) || (Math.abs(past) < 0.15 && Math.abs(velocity) < 0.004)
    state.current = settled ? edge : edge + past
    state.velocity = settled ? 0 : velocity
    state.target = edge
    return !settled
  }
  state.current = lerp(state.target, state.current, Math.exp(-state.decay * elapsed))
  if (Math.abs(state.current - state.target) < 0.01) state.current = state.target
  // Just gone past an end: the spring takes over at this speed.
  const past = state.current !== clampScroll(state.current, extent) && state.target !== clampScroll(state.target, extent)
  state.velocity = past && !state.dragging ? slowed((state.target - state.current) * state.decay) : 0
  return state.current !== state.target || state.current !== clampScroll(state.current, extent)
}

/**
 * A wheel turn (ScrollContainer.OnScroll). A mouse wheel moves in notches and eases slowly; a trackpad sends many small
 * precise moves, which follow the fingers closely.
 */
export function wheelTo(state: ScrollState, event: Pick<WheelEvent, 'deltaY' | 'deltaMode'>, extent: number, extension = CLAMP_EXTENSION): void {
  const notches = event.deltaMode === 1 ? event.deltaY / 3 : event.deltaMode === 2 ? event.deltaY * 8 : event.deltaY / 100
  const precise = event.deltaMode === 0 && Math.abs(event.deltaY) < 50
  const by = precise ? event.deltaY : SCROLL_DISTANCE * notches
  const past = state.current - clampScroll(state.current, extent)
  if (past !== 0 && past * by > 0) {
    // Already stretched: a push outward adds speed, less the further it is stretched.
    state.velocity = slowed((state.velocity ?? 0) + by * 0.014 * Math.max(0, 1 - Math.abs(past) / MOST_STRETCH))
    return
  }
  scrollTo(state, (past !== 0 ? clampScroll(state.current, extent) : state.target) + by, extent, precise ? DECAY_PRECISE : DECAY_SCROLL, extension)
}

/** Follows a finger or a held mouse (ScrollContainer.OnDrag, OnDragEnd), and flings on release. */
export class DragTracker {
  private lastTime = 0
  private averageTime = 0
  private averageDelta = 0

  start(now: number): void {
    this.lastTime = now
    this.averageTime = 0
    this.averageDelta = 0
  }

  /** `delta` is how far the pointer moved down since the last move. */
  move(state: ScrollState, delta: number, now: number, extent: number): void {
    const timeDelta = now - this.lastTime
    const decay = 0.95 ** timeDelta
    this.averageTime = this.averageTime * decay + timeDelta
    this.averageDelta = this.averageDelta * decay - delta
    this.lastTime = now
    let offset = -delta
    const clamped = clampScroll(state.target + offset, extent) - clampScroll(state.target, extent)
    // Past either end the list follows less the further it is pulled, so the edge is felt.
    const past = Math.abs(state.target - clampScroll(state.target, extent))
    offset = clamped + (offset - clamped) * 0.55 * Math.max(0, 1 - past / (MOST_STRETCH * 1.3))
    state.target += offset
    state.current = state.target
  }

  end(state: ScrollState, now: number, extent: number): void {
    state.dragging = false
    if (this.averageTime <= 0) return
    let velocity = this.averageDelta / this.averageTime
    if (Math.abs(0.95 ** (now - this.lastTime) * velocity) < 0.1) velocity = 0
    if (state.current !== clampScroll(state.current, extent)) {
      state.velocity = slowed(velocity)
      state.target = state.current
      return
    }
    const distance = velocity / (1 - Math.exp(-DECAY_DRAG))
    scrollTo(state, state.target + distance, extent, DECAY_DRAG, MOST_STRETCH * 6)
  }
}

/**
 * How far a panel stands back for its distance from the middle of the list, so the list curves like the edge of a wheel
 * (Carousel.offsetX). `dist` runs from 0 in the middle to 1 at the top or bottom edge.
 */
export function offsetX(dist: number, halfHeight: number): number {
  const circleRadius = 3
  return (circleRadius - Math.sqrt(Math.max(0, circleRadius * circleRadius - dist * dist))) * halfHeight
}
