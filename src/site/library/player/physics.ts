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
const DECAY_CLAMPING = 0.012
/** How far past either end the list may be pulled before it springs back (ScrollContainer.ClampExtension, 500 there). */
export const CLAMP_EXTENSION = 170

export interface ScrollState {
  current: number
  target: number
  decay: number
  dragging: boolean
}

export function clampScroll(position: number, extent: number, extension = 0): number {
  return Math.max(Math.min(position, extent + extension), -extension)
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

/** One frame of ScrollContainer.updatePosition. Returns whether the list is still moving. */
export function stepScroll(state: ScrollState, extent: number, elapsed: number): boolean {
  let decay = state.decay
  if (!state.dragging && state.current !== clampScroll(state.current, extent) && state.target !== clampScroll(state.target, extent, -0.01)) {
    state.target = clampScroll(state.target, extent, CLAMP_EXTENSION)
    if ((state.current < state.target && state.target < 0) || (state.current > state.target && state.target > extent)) decay = DECAY_CLAMPING * 2
    state.target = lerp(clampScroll(state.target, extent), state.target, Math.exp(-DECAY_CLAMPING * elapsed))
    if (Math.abs(clampScroll(state.target, extent) - state.target) < 0.01) state.target = clampScroll(state.target, extent)
  }
  state.current = lerp(state.target, state.current, Math.exp(-decay * elapsed))
  if (Math.abs(state.current - state.target) < 0.01) state.current = state.target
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
  // Past an end each turn moves it less and less, so it stretches like something held and never runs away.
  const over = Math.abs(state.target - clampScroll(state.target, extent))
  const outward = over > 0 && (state.target < 0 ? by < 0 : by > 0)
  const give = outward ? Math.max(0, 1 - over / CLAMP_EXTENSION) * 0.6 : 1
  scrollTo(state, state.target + by * give, extent, precise ? DECAY_PRECISE : DECAY_SCROLL, extension)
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
    // Past either end the list moves half as far, so the edge is felt.
    offset = clamped + (offset - clamped) / 2
    state.target += offset
    state.current = state.target
  }

  end(state: ScrollState, now: number, extent: number): void {
    state.dragging = false
    if (this.averageTime <= 0) return
    let velocity = this.averageDelta / this.averageTime
    if (Math.abs(0.95 ** (now - this.lastTime) * velocity) < 0.1) velocity = 0
    const distance = velocity / (1 - Math.exp(-DECAY_DRAG))
    scrollTo(state, state.target + distance, extent, DECAY_DRAG)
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
