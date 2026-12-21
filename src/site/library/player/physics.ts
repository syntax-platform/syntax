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
/** Snappy trackpad tracking (osu! uses 0.05; 0.04 stays glued to fingers while smoothing uneven browser wheel ticks). */
export const DECAY_PRECISE = 0.04
export const DECAY_JUMP = 0.01
/** Slower than a jump, in step with the courses coming out of their section. */
export const DECAY_REVEAL = 0.0085
/** How far past either end the list can be stretched, however hard it is thrown. */
export const MOST_STRETCH = 210
/** How far past an end `target` may sit while driving an elastic stretch. */
export const CLAMP_EXTENSION = 260
/** How quickly an out-of-bounds target relaxes back to the edge once you let go, per ms. */
const DECAY_CLAMPING = 0.006
/** How calmly `current` glides back to the edge once returning, per ms (never inherits fast trackpad `DECAY_PRECISE`). */
const DECAY_RETURN = 0.01
/** Wait this many ms after the last active outward wheel push before releasing back, so it never fights your fingers. */
const OUTWARD_HOLD_MS = 80

export interface ScrollState {
  current: number
  target: number
  decay: number
  dragging: boolean
  /** Timestamp (ms) of the previous wheel event, so continuous trackpad streams stay crisp without a speed cliff. */
  lastWheelTime?: number
  /** Timestamp (ms) of the last active outward wheel push; while held, snap-back waits instead of fighting you. */
  lastOutwardPush?: number
  /** Monotonic virtual clock (ms) advanced by `stepScroll` when callers do not supply wall-clock timestamps. */
  clock?: number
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

/**
 * One frame of scrolling. Inside `[0, extent]` this is pure exponential easing (ScrollContainer.updatePosition).
 * Past either end, it waits briefly while your fingers are actively pushing outward so it never fights you; as soon as
 * you pause or lift off, `target` relaxes smoothly to the edge and `current` glides cleanly home without bouncing.
 * Returns whether the list is still moving.
 */
export function stepScroll(state: ScrollState, extent: number, elapsed: number, now?: number): boolean {
  const clock = now ?? (state.clock ?? 0) + elapsed
  state.clock = clock

  const edge = clampScroll(state.current, extent)
  const outOfBounds = state.current !== edge
  const sentInside = extent > 0.02 && state.target > 0.01 && state.target < extent - 0.01
  const holdingOutward = state.lastOutwardPush !== undefined && clock - state.lastOutwardPush < OUTWARD_HOLD_MS

  let decay = state.decay
  if (!state.dragging && outOfBounds && !sentInside) {
    state.target = clampScroll(state.target, extent, CLAMP_EXTENSION)

    if (!holdingOutward) {
      state.lastOutwardPush = undefined
      const targetEdge = clampScroll(state.target, extent)
      if (state.target !== targetEdge) {
        state.target = lerp(targetEdge, state.target, Math.exp(-DECAY_CLAMPING * elapsed))
        if (Math.abs(state.target - targetEdge) < 0.05) state.target = targetEdge
      }

      const returning =
        (state.current < 0 && state.target >= state.current) ||
        (state.current > extent && state.target <= state.current)
      // Keep the calm reveal speed for section glides; otherwise use the calm rubber-band return speed
      // instead of inheriting fast trackpad `DECAY_PRECISE`.
      if (returning && decay !== DECAY_REVEAL) {
        decay = DECAY_RETURN
      }
    }
  }

  state.current = lerp(state.target, state.current, Math.exp(-decay * elapsed))
  if (Math.abs(state.current - state.target) < 0.05) state.current = state.target

  const settledEdge = clampScroll(state.current, extent)
  if (!state.dragging && !holdingOutward && state.target === settledEdge && Math.abs(state.current - settledEdge) < 0.15) {
    state.current = settledEdge
  }

  return (
    holdingOutward ||
    state.current !== state.target ||
    state.current !== clampScroll(state.current, extent)
  )
}

/**
 * A wheel turn or trackpad move (ScrollContainer.OnScroll).
 * - Inside the list: 1:1 snappy trackpad tracking or smooth mouse-wheel notches.
 * - Pushing outward past an edge: smooth hyperbolic rubber-band stretch that never fights active finger movement.
 * - Tiny post-lift trackpad inertia trickles while already returning are ignored so snap-back stays clean.
 * - Scrolling inward while stretched: immediately cancels outward stretch and accumulates 1:1 back into the list.
 */
export function wheelTo(
  state: ScrollState,
  event: Pick<WheelEvent, 'deltaY' | 'deltaMode'> & { timeStamp?: number },
  extent: number,
  extension = CLAMP_EXTENSION,
): void {
  if (event.deltaY === 0) return
  const now = event.timeStamp ?? state.clock ?? 0
  const dt = state.lastWheelTime !== undefined ? now - state.lastWheelTime : 1000
  state.lastWheelTime = now

  const precise = event.deltaMode === 0 && (Math.abs(event.deltaY) < 48 || (dt >= 0 && dt < 38))
  const by = precise
    ? event.deltaY
    : event.deltaMode === 1
      ? event.deltaY * 28
      : event.deltaMode === 2
        ? event.deltaY * 600
        : SCROLL_DISTANCE * (event.deltaY / 100)
  const decay = precise ? DECAY_PRECISE : DECAY_SCROLL

  if (extension <= 0) {
    state.lastOutwardPush = undefined
    scrollTo(state, state.target + by, extent, decay, 0)
    return
  }

  const past = state.current - clampScroll(state.current, extent)
  const targetPast = state.target - clampScroll(state.target, extent)

  // Scrolling INWARD while stretched: immediately cancel stretch hold and accumulate inward without losing a pixel.
  if (past < 0 && by > 0) {
    state.lastOutwardPush = undefined
    scrollTo(state, Math.max(state.target, state.current) + by, extent, decay, extension)
    return
  }
  if (past > 0 && by < 0) {
    state.lastOutwardPush = undefined
    scrollTo(state, Math.min(state.target, state.current) + by, extent, decay, extension)
    return
  }

  const aimingOutward =
    (past < 0 && by < 0) ||
    (past > 0 && by > 0) ||
    (targetPast < 0 && by < 0) ||
    (targetPast > 0 && by > 0) ||
    state.target + by < 0 ||
    state.target + by > extent

  if (aimingOutward) {
    const returning =
      (past < 0 && state.target > state.current) ||
      (past > 0 && state.target < state.current)

    // Tiny decelerating trackpad inertia tail (<= 3px) while already returning: let the smooth return finish uninterrupted.
    if (precise && returning && Math.abs(by) <= 3) return

    const inside = clampScroll(state.target + by, extent) - clampScroll(state.target, extent)
    const extra = by - inside
    const stretch = Math.max(Math.abs(past), Math.abs(targetPast))
    const resist = 1 / (1 + stretch / 120)
    const limit = Math.min(extension, MOST_STRETCH)

    // For a continuous trackpad push (|by| > 3), hold snap-back until fingers lift so it never fights your hand.
    // For a single discrete mouse wheel click, let it smoothly arc out and return immediately without pausing.
    if (precise && Math.abs(by) > 3) {
      state.lastOutwardPush = now
    }

    // If re-stretching while returning, catch cleanly from `current` so there is zero dead zone.
    const base = returning ? state.current : state.target
    scrollTo(state, base + inside + extra * resist, extent, decay, limit)
    return
  }

  state.lastOutwardPush = undefined
  scrollTo(state, state.target + by, extent, decay, extension)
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
    state.lastOutwardPush = undefined
    const timeDelta = Math.max(0, now - this.lastTime)
    const decay = 0.95 ** timeDelta
    this.averageTime = this.averageTime * decay + timeDelta
    this.averageDelta = this.averageDelta * decay - delta
    this.lastTime = now
    let offset = -delta
    const clamped = clampScroll(state.target + offset, extent) - clampScroll(state.target, extent)
    // Smooth hyperbolic rubber-band past either end so dragging always feels elastic and never hits a hard wall.
    const past = Math.abs(state.target - clampScroll(state.target, extent))
    const resist = 0.55 / (1 + past / 140)
    offset = clamped + (offset - clamped) * resist
    state.target += offset
    state.current = state.target
  }

  end(state: ScrollState, now: number, extent: number): void {
    state.dragging = false
    state.lastOutwardPush = undefined
    if (this.averageTime <= 0) return
    let velocity = this.averageDelta / this.averageTime
    if (Math.abs(0.95 ** Math.max(0, now - this.lastTime) * velocity) < 0.1) velocity = 0
    const distance = velocity / (1 - Math.exp(-DECAY_DRAG))
    const past = state.current - clampScroll(state.current, extent)
    if (past !== 0) {
      if (past * velocity > 0) {
        scrollTo(state, state.current + distance * 0.25, extent, DECAY_DRAG, MOST_STRETCH)
      } else if (velocity !== 0) {
        scrollTo(state, state.current + distance, extent, DECAY_DRAG, CLAMP_EXTENSION)
      } else {
        state.target = state.current
        state.decay = DECAY_DRAG
      }
      return
    }
    scrollTo(state, state.target + distance, extent, DECAY_DRAG, CLAMP_EXTENSION)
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
