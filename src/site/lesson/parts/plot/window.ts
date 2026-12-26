// The part of the plane a page about a moving shape shows: as close as its shapes let it, and wide enough to fill its room.
import { useEffect, useRef, useState } from 'react'
import type { Corner, ShapeMove } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { viewOf, type Range, type Sheet } from './view'

export interface Window { x: Range; y: Range }

const GLIDE = 320

/** Round every shape and mirror, one step wider on each side, with the corner of the axes in sight. */
export function windowRound(shapes: readonly (readonly Corner[])[], moves: readonly ShapeMove[]): Window {
  const mirrors = moves.flatMap(move => ('mirror' in move ? [move.mirror] : []))
  const reach = (axis: 0 | 1): Range => {
    const all = [...shapes.flat().map(corner => corner[axis]), ...mirrors.filter(([name]) => name === 'xy'[axis]).map(([, at]) => at)]
    return { min: Math.min(0, Math.floor(Math.min(...all)) - 1), max: Math.max(0, Math.ceil(Math.max(...all)) + 1) }
  }
  return { x: reach(0), y: reach(1) }
}

const wider = ({ min, max }: Range, turn: number): Range => (turn % 2 ? { min: min - 1, max } : { min, max: max + 1 })
const MOST = 40

/** More of the paper on both sides, for as long as nothing on it gets smaller. A step is as long across as it is up. */
export function filling({ x, y }: Window, sheet: Sheet | undefined): Window {
  const unit = (window: Window) => viewOf(window.x, window.y, sheet, true, {}, true).scale
  const isEven = ([across, up]: [number, number]) => Math.abs(across - up) < 0.01
  let window = { x, y }
  for (let turn = 0; turn < MOST; turn++) {
    const [now, across, up] = [unit(window), { ...window, x: wider(window.x, turn) }, { ...window, y: wider(window.y, turn) }]
    if (!isEven(now)) {
      window = window.x.max - window.x.min > window.y.max - window.y.min ? up : across
      continue
    }
    const next = [across, up].find(one => isEven(unit(one)) && unit(one)[0] >= now[0] - 0.01)
    if (!next) break
    window = next
  }
  return window
}

const between = (from: Range, to: Range, part: number): Range => ({ min: from.min + (to.min - from.min) * part, max: from.max + (to.max - from.max) * part })
const same = (a: Window, b: Window) => a.x.min === b.x.min && a.x.max === b.x.max && a.y.min === b.y.min && a.y.max === b.y.max

/** The window goes to where it is wanted, and is there at once when the page is new or its room has changed. */
export function useWindow(wanted: Window, sheet: Sheet | undefined): Window {
  const [shown, setShown] = useState<{ window: Window; sheet: Sheet | undefined }>({ window: wanted, sheet })
  const now = useRef(shown.window)
  const there = shown.sheet !== sheet || prefersReducedMotion()
  now.current = there ? wanted : shown.window
  const { x, y } = wanted
  useEffect(() => {
    const [from, to] = [now.current, { x: { min: x.min, max: x.max }, y: { min: y.min, max: y.max } }]
    if (same(from, to)) return setShown({ window: to, sheet })
    let start: number | undefined
    let frame = requestAnimationFrame(function step(time) {
      const part = Math.min(1, (time - (start ??= time)) / GLIDE)
      const eased = 1 - (1 - part) ** 3
      setShown({ window: part === 1 ? to : { x: between(from.x, to.x, eased), y: between(from.y, to.y, eased) }, sheet })
      if (part < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [x.min, x.max, y.min, y.max, sheet])
  return now.current
}
