// Taking hold of something that stands for numbers: what the finger, the arrow keys and the sounds do, the same for a slider, a
// number line and a part of a drawing. (The graph moves its points and lines together, in PlotPage, by the same steps.)
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useDrag, type TouchStart } from './drag'
import { clamp, leanBy, snap, stepOf, turnedAt, type Numbers, type Stops } from './stepping'

export interface Point { x: number; y: number }
export type HoldCue = (name: 'lift' | 'step' | 'drop') => void
const STILL: Point = { x: 0, y: 0 }

/** Whether something is pressed, from the moment it is. */
export function usePressed() {
  const [pressed, setPressed] = useState(false)
  useEffect(() => {
    if (!pressed) return
    const off = () => setPressed(false)
    const all = ['pointerup', 'pointercancel', 'blur'] as const
    for (const name of all) window.addEventListener(name, off)
    return () => { for (const name of all) window.removeEventListener(name, off) }
  }, [pressed])
  return [pressed, () => setPressed(true)] as const
}

export interface Holding {
  /** The numbers it changes, and where each can stand. */
  stops: Record<string, Stops>
  values: Numbers
  /** The numbers for a place, not yet put on a step. */
  read(point: Point): Numbers
  /** Where it stands now, in the same pixels. */
  at: Point
  way: 'x' | 'y' | 'both'
  /** The numbers the arrow keys change: across first, then up. One number answers to all four. */
  keys?: readonly [across: string, up?: string]
  locked: boolean
  cue?: HoldCue
  /** What is drawn while it is in the hand, in the same frame, and when it is let go. */
  onDraw?(numbers: Numbers): void
  onRelease?(): void
  onChange(numbers: Numbers): void
}

export function useHold(thing: Holding) {
  const drag = useDrag()
  const [pressed, press] = usePressed()
  const [lean, setLean] = useState(STILL)
  const latest = useRef(thing)
  latest.current = thing
  const clicked = useRef(0)
  const names = Object.keys(thing.stops)

  /** A fast hand hears a run of clicks and never a buzz. */
  const put = (next: Numbers) => {
    const { values, onChange, cue } = latest.current
    if (names.every(name => next[name] === values[name])) return
    onChange({ ...values, ...next })
    const now = performance.now()
    if (now - clicked.current < 35) return
    clicked.current = now
    cue?.('step')
  }

  /** `from` is where it is taken to be held: where it stands, so that taking it never moves it. `small` is how much smaller it is drawn than it says. */
  const take = (event: PointerEvent<HTMLElement>, from: Point, small = 1, touch: TouchStart = 'held') => {
    if (thing.locked || event.button > 0) return
    press()
    const { clientX, clientY } = event
    const { read } = thing
    let turned = { ...thing.values }
    let begun = false
    drag(event, {
      lift() {
        thing.cue?.('lift')
        navigator.vibrate?.(6)
      },
      move(x, y) {
        const finger = { x: from.x + (x - clientX) / small, y: from.y + (y - clientY) / small }
        const raw = read(finger)
        flushSync(() => {
          const { values, stops, onDraw } = latest.current
          const under = Object.fromEntries(names.map(name => [name, clamp(raw[name]!, stops[name]!.min, stops[name]!.max)]))
          const rest = Object.fromEntries(names.map(name => [name, stepOf(under[name]!, values[name]!, turned[name]!, stops[name]!.step, value => snap(value, stops[name]!))]))
          turned = Object.fromEntries(names.map(name => [name, turnedAt(under[name]!, values[name]!, rest[name]!, turned[name]!, stops[name]!.step)]))
          put(rest)
          if (!begun || names.some(name => rest[name] !== values[name])) onDraw?.(rest)
          begun = true
        })
        const { at, way, stops, values } = latest.current
        // Past its last place it does not lean out of the drawing.
        const ended = names.every(name => (raw[name]! <= stops[name]!.min || raw[name]! >= stops[name]!.max) && Math.abs(raw[name]! - values[name]!) <= stops[name]!.step)
        setLean(ended ? STILL : { x: way === 'y' ? 0 : leanBy(finger.x - at.x), y: way === 'x' ? 0 : leanBy(finger.y - at.y) })
      },
      end() {
        latest.current.cue?.('drop')
        setLean(STILL)
        latest.current.onRelease?.()
      },
    }, touch)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const [across, up = across] = thing.keys ?? [names[0]!, names[1]]
    const far = Math.max(1, Math.round((thing.stops[up]!.max - thing.stops[up]!.min) / thing.stops[up]!.step / 10))
    const turn = ({ ArrowRight: [across, 1], ArrowLeft: [across, -1], ArrowUp: [up, 1], ArrowDown: [up, -1], PageUp: [up, far], PageDown: [up, -far], Home: [across, -Infinity], End: [across, Infinity] } as Record<string, [string, number]>)[event.key]
    if (!turn || thing.locked) return
    event.preventDefault()
    const [name, by] = turn
    const range = thing.stops[name]!
    put({ [name]: Number.isFinite(by) ? snap(latest.current.values[name]! + by * range.step, range) : by < 0 ? range.min : snap(range.max, range) })
  }

  return { held: pressed, lean, take, put, onKeyDown }
}
