import { useCallback, useLayoutEffect, useRef, type PointerEvent } from 'react'
import { usePrefersReducedMotion } from '../../ui/useMedia'

/** How firmly a ring is drawn to where it is going, per second. It keeps the speed it was let go at and never overshoots. */
const PULL = 15
/** How far a throw carries, as ms of the speed it was let go at. */
const THROW_MS = 190
/** Let go of faster than this, in px a ms, a ring goes on to the next place however short the way it was carried. */
const FLICK = 0.22
/** A wheel that has been still for this long has been let go of. */
const WHEEL_REST_MS = 110
const TAP_PX = 7
/** Pulled this far up or down, what is held opens instead of turning. */
const PULL_PX = 34

interface Turn {
  /** The place at the front, between two whole numbers while the ring moves. */
  at: number
  to: number
  /** Places a second. */
  speed: number
  held: boolean
}

/**
 * A ring you turn: the lessons round a world, and the worlds round the sky. A finger or a held mouse carries it, a flick
 * sends it on, a wheel turns it, and it always comes to rest with one place at the front. `draw` moves what is on it by
 * transform alone; React hears of it only when another place comes to the front.
 */
export function useTurn({ index, first, last, draw, onIndex, onGrab }: {
  index: number
  first: number
  last: number
  draw: (at: number) => void
  onIndex: (index: number) => void
  /** Told as the ring is taken hold of; what it answers is where the ring is held. */
  onGrab?: (at: number) => number
}) {
  const still = usePrefersReducedMotion()
  const turn = useRef<Turn>({ at: index, to: index, speed: 0, held: false })
  const frame = useRef(0)
  const rest = useRef(0)
  const latest = useRef({ index, first, last, draw, onIndex, onGrab, still })
  latest.current = { index, first, last, draw, onIndex, onGrab, still }

  const run = useCallback(() => {
    if (frame.current) return
    let before = 0
    const step = (now: number) => {
      const state = turn.current
      frame.current = 0
      if (state.held) return
      const s = before ? Math.min(0.1, (now - before) / 1000) : 1 / 60
      before = now
      const off = state.at - state.to
      const push = state.speed + PULL * off
      const left = Math.exp(-PULL * s)
      state.at = state.to + (off + push * s) * left
      state.speed = (state.speed - PULL * push * s) * left
      if (latest.current.still || (Math.abs(state.at - state.to) < 0.001 && Math.abs(state.speed) < 0.02)) {
        state.at = state.to
        state.speed = 0
      } else {
        frame.current = requestAnimationFrame(step)
      }
      latest.current.draw(state.at)
    }
    frame.current = requestAnimationFrame(step)
  }, [])

  // Chosen from elsewhere, such as a key or a press: turn to it.
  useLayoutEffect(() => {
    if (turn.current.held || turn.current.to === index) return
    turn.current.to = index
    run()
  }, [index, run])

  // A new size, or new things on the ring: put everything in its place before it is seen.
  useLayoutEffect(() => {
    draw(turn.current.at)
  }, [draw])

  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      window.clearTimeout(rest.current)
      frame.current = 0
    },
    [],
  )

  const grab = useCallback(() => {
    const state = turn.current
    if (state.held) return
    state.held = true
    state.speed = 0
    state.at = latest.current.onGrab?.(state.at) ?? state.at
  }, [])

  const carry = useCallback((to: number) => {
    const { first, last, index, onIndex, draw } = latest.current
    const over = to < first ? to - first : to > last ? to - last : 0
    turn.current.at = to - over + over / (1 + Math.abs(over) * 2.4)
    draw(turn.current.at)
    const near = Math.round(Math.min(last, Math.max(first, to)))
    if (near !== index) onIndex(near)
  }, [])

  /** `speed` in places a ms, over places `spacing` px apart, carrying at most `reach` places on. */
  const letGo = useCallback((speed: number, spacing: number, reach: number) => {
    const { first, last, index, onIndex } = latest.current
    const state = turn.current
    if (!state.held) return
    state.held = false
    state.speed = speed * 1000
    const thrown = Math.round(state.at + Math.max(-reach, Math.min(reach, speed * THROW_MS)))
    const flicked = Math.abs(speed) * spacing < FLICK ? thrown : speed > 0 ? Math.max(thrown, Math.floor(state.at) + 1) : Math.min(thrown, Math.ceil(state.at) - 1)
    state.to = Math.min(last, Math.max(first, flicked))
    if (state.to !== index) onIndex(state.to)
    run()
  }, [run])

  /** What a hand takes hold of to turn the ring. One ring may have several, each with its own spacing; keep it in a memo. */
  const grip = useCallback(
    (spacing: number, reach: number, onPull?: (way: 'up' | 'down') => void) => {
      let drag: { id: number; x: number; y: number; from: number; moved: boolean; lastX: number; lastT: number; speed: number } | null = null
      let turned = false
      return {
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
          turned = false
          if (event.button !== 0 || drag) return
          drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: 0, moved: false, lastX: event.clientX, lastT: event.timeStamp, speed: 0 }
        },
        onPointerMove: (event: PointerEvent<HTMLElement>) => {
          if (!drag || drag.id !== event.pointerId) return
          if (!drag.moved) {
            const down = event.clientY - drag.y
            if (Math.abs(event.clientX - drag.x) < Math.max(TAP_PX, Math.abs(down) * 0.8)) {
              if (!onPull || Math.abs(down) < PULL_PX) return
              drag = null
              turned = true
              onPull(down < 0 ? 'up' : 'down')
              return
            }
            drag.moved = turned = true
            drag.x = event.clientX
            grab()
            drag.from = turn.current.at
            event.currentTarget.setPointerCapture?.(event.pointerId)
          }
          const passed = Math.max(1, event.timeStamp - drag.lastT)
          drag.speed = drag.speed * 0.55 + ((drag.lastX - event.clientX) / spacing / passed) * 0.45
          drag.lastX = event.clientX
          drag.lastT = event.timeStamp
          carry(drag.from + (drag.x - event.clientX) / spacing)
        },
        onPointerUp: (event: PointerEvent<HTMLElement>) => {
          if (!drag || drag.id !== event.pointerId) return
          const { moved, lastT, speed } = drag
          drag = null
          if (moved) letGo(event.timeStamp - lastT > 90 ? 0 : speed, spacing, reach)
        },
        onPointerCancel: (event: PointerEvent<HTMLElement>) => {
          if (!drag || drag.id !== event.pointerId) return
          const { moved } = drag
          drag = null
          if (moved) letGo(0, spacing, reach)
        },
        // The press that ends a turn is not a press on what it ended over.
        onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
          if (!turned) return
          turned = false
          event.preventDefault()
          event.stopPropagation()
        },
      }
    },
    [grab, carry, letGo],
  )

  const wheel = useCallback((delta: number, notch: boolean, spacing: number) => {
    const { index, first, last, onIndex } = latest.current
    if (notch) {
      const to = Math.min(last, Math.max(first, index + Math.sign(delta)))
      if (to !== index) onIndex(to)
      return
    }
    grab()
    carry(turn.current.at + delta / spacing)
    window.clearTimeout(rest.current)
    rest.current = window.setTimeout(() => letGo(0, spacing, 0), WHEEL_REST_MS)
  }, [grab, carry, letGo])

  return { grip, wheel }
}
