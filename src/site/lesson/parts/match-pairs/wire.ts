// The wire in the hand. It is drawn straight onto the page once a frame, never through React, so it keeps up with
// the finger. Near a place it can go, its end is drawn in and holds there until the finger is clearly away.
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useEffect, useRef, type RefObject } from 'react'


export interface Point { x: number; y: number }

/** Leaves its first end sideways and enters its second end sideways, as a cable does. */
export function wirePath(from: Point, to: Point, toRight: boolean, settled = 1): string {
  const away = Math.max(18, Math.abs(to.x - from.x) * 0.55) * (toRight ? 1 : -1)
  const n = (value: number) => Math.round(value * 10) / 10
  return `M${n(from.x)} ${n(from.y)}C${n(from.x + away)} ${n(from.y)} ${n(to.x - away * settled)} ${n(to.y)} ${n(to.x)} ${n(to.y)}`
}

export function useHeldWire(group: RefObject<SVGGElement | null>) {
  const held = useRef<{ from: Point; toRight: boolean; at: Point; port: Point; pull: number; to: number; leaving: boolean } | null>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const draw = () => {
    frame.current = 0
    const wire = held.current
    if (!wire || !group.current) return
    const gap = wire.to - wire.pull
    wire.pull = Math.abs(gap) < 0.01 || prefersReducedMotion() ? wire.to : wire.pull + gap * 0.34
    const end = { x: wire.at.x + (wire.port.x - wire.at.x) * wire.pull, y: wire.at.y + (wire.port.y - wire.at.y) * wire.pull }
    const path = wirePath(wire.from, end, wire.toRight, wire.pull)
    for (const line of group.current.querySelectorAll('path')) line.setAttribute('d', path)
    group.current.querySelector('circle')?.setAttribute('transform', `translate(${end.x} ${end.y})`)
    if (wire.pull !== wire.to) frame.current = requestAnimationFrame(draw)
    else if (wire.leaving) hide()
  }
  const hide = () => {
    held.current = null
    group.current?.setAttribute('visibility', 'hidden')
  }

  return {
    lift(from: Point, toRight: boolean) {
      held.current = { from, toRight, at: from, port: from, pull: 0, to: 0, leaving: false }
      group.current?.setAttribute('visibility', 'visible')
    },
    /** `port` is the place it is drawn to, if one is near. */
    move(at: Point, port: Point | null) {
      const wire = held.current
      if (!wire) return
      wire.at = at
      if (port) wire.port = port
      wire.to = port ? 1 : 0
      cancelAnimationFrame(frame.current)
      draw()
    },
    /** Joined, it is replaced at once by the wire that stays. Let go anywhere else, it runs back to where it began. */
    drop(joined: boolean) {
      const wire = held.current
      cancelAnimationFrame(frame.current)
      if (joined || !wire) return hide()
      Object.assign(wire, { port: wire.from, pull: 0, to: 1, leaving: true })
      draw()
    },
  }
}
