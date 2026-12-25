// The pages of a passage, one or two side by side as in an open book. The ones before and after stand ready beside
// them, so a turn slides one away and the next in, with a finger or without, and nothing on a page ever moves in it.
import { useCallback, useLayoutEffect, useRef, type Ref, type TouchEvent } from 'react'
import type { MarkedPart, Passage, PassageInput } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { PassageHead, PassageText } from './PassageText'
import { usePages } from './usePages'

const TURN = { duration: 420, easing: 'cubic-bezier(.22,.8,.24,1)' }
/** How far a finger goes to turn the page, and how fast one goes that turns it sooner. */
const FAR = 56
const FLICK = 0.45

export interface Opened {
  /** The first page in sight and the last one, counted from 1. */
  first: number
  last: number
  of: number
  canGoBack: boolean
  canGoOn: boolean
  /** Turns, or goes down a sentence that is taller than its page. `quietly` leaves the keyboard where it is. */
  turn(way: 1 | -1, quietly?: boolean): void
}

/** "3 of 7", or "1 and 2 of 6" where two pages are open. */
export const placeSaid = ({ first, last, of }: Opened) => `${first}${last > first ? ` and ${last}` : ''} of ${of}`

export interface LeavesProps {
  input: PassageInput
  passage: Passage
  marked?: readonly MarkedPart[]
  /** Pages side by side. */
  across: 1 | 2
  /** The piece the reader is at. */
  place: number
  onPlace(piece: number): void
  /** Told whenever what is open changes, before it is painted. */
  onOpen(opened: Opened): void
  ref?: Ref<HTMLDivElement>
}

export function Leaves({ input, passage, marked, across, place, onPlace, onOpen, ref }: LeavesProps) {
  const view = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const cut = usePages(passage, view, copy)
  const starts = cut?.starts ?? [0]
  const side = starts.length > 1 ? across : 1
  const leaves = Math.ceil(starts.length / side)
  const at = Math.floor((starts.filter(start => start <= place).length - 1) / side)

  /** How the leaf now open came to be: which way, from how far under a finger, and whether the keyboard goes with it. */
  const came = useRef<{ from: number; focus: boolean } | null>(null)
  const moving = useRef<Animation | null>(null)
  const before = useRef(at)

  const slide = useCallback((from: number) => {
    const box = track.current
    if (!box?.animate) return
    moving.current?.cancel()
    const calm = prefersReducedMotion()
    box.dataset.moving = calm ? 'calm' : ''
    const run = box.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateX(${from}px)` }, { transform: 'none' }], calm ? 120 : TURN)
    moving.current = run
    run.onfinish = run.oncancel = () => {
      if (moving.current !== run) return
      moving.current = null
      delete box.dataset.moving
    }
  }, [])

  useLayoutEffect(() => {
    const way = at - before.current
    before.current = at
    const how = came.current
    came.current = null
    const box = track.current
    if (!box || !how || !way) return
    box.style.transform = ''
    // Where the words are on the screen now, so a second press while one turn runs goes on from there.
    slide(how.from + way * box.clientWidth)
    const open = box.querySelector<HTMLElement>('[data-open]')
    if (open) open.scrollTop = 0
    if (how.focus) open?.focus({ preventScroll: true })
  }, [at, slide])

  const go = (way: 1 | -1, from: number, focus: boolean) => {
    const start = starts[(at + way) * side]
    if (at + way < 0 || start === undefined) return false
    came.current = { from, focus }
    onPlace(start)
    return true
  }
  const turn = (way: 1 | -1, quietly = false) => {
    const box = track.current
    const page = box?.querySelector<HTMLElement>('[data-open] [data-long]')
    const under = page ? page.scrollHeight - page.clientHeight - page.scrollTop : 0
    if (page && way === 1 && under > 8) {
      page.scrollBy({ top: Math.min(under, page.clientHeight * 0.85), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      return
    }
    const running = moving.current && box ? new DOMMatrix(getComputedStyle(box).transform).m41 : 0
    go(way, running, !quietly || (way === -1 ? at + way <= 0 : at + way >= leaves - 1))
  }
  const now = useRef(turn)
  now.current = turn

  const open = useRef(onOpen)
  open.current = onOpen
  const first = at * side + 1
  const last = Math.min(starts.length, first + side - 1)
  useLayoutEffect(() => {
    if (cut) open.current({ first, last, of: cut.starts.length, canGoBack: first > 1, canGoOn: last < cut.starts.length, turn: (way, quietly) => now.current(way, quietly) })
  }, [cut, first, last])

  // The page goes with a finger that goes sideways. Up and down is left to the screen.
  const finger = useRef<{ x: number; y: number; dx: number; sideways: boolean | null; time: number } | null>(null)
  const down = (event: TouchEvent) => {
    const touch = event.touches[0]!
    finger.current = leaves > 1 && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, dx: 0, sideways: null, time: event.timeStamp } : null
  }
  const move = (event: TouchEvent) => {
    const held = finger.current
    const touch = event.touches[0]!
    const box = track.current
    if (!held || held.sideways === false || !box) return
    const dx = touch.clientX - held.x
    held.sideways ??= Math.hypot(dx, touch.clientY - held.y) < 8 ? null : Math.abs(dx) > Math.abs(touch.clientY - held.y) * 1.3
    if (!held.sideways) return
    const stuck = dx < 0 ? at === leaves - 1 : at === 0
    held.dx = stuck ? dx / 4 : dx
    moving.current?.cancel()
    box.dataset.moving = ''
    box.style.transform = `translateX(${held.dx}px)`
  }
  const up = (event: TouchEvent) => {
    const held = finger.current
    finger.current = null
    const box = track.current
    if (!held?.sideways || !box) return
    const fast = Math.abs(held.dx) / Math.max(1, event.timeStamp - held.time) > FLICK
    if (event.type !== 'touchcancel' && Math.abs(held.dx) > (fast ? 16 : FAR) && go(held.dx < 0 ? 1 : -1, held.dx, true)) return
    box.style.transform = ''
    slide(held.dx)
  }

  return (
    <div
      ref={node => { view.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node }}
      className="sx-leaves" data-form={passage.form} data-one={starts.length === 1 || undefined}
      onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}
    >
      <div ref={copy} className="sx-passage-text sx-leaf-page sx-leaf-copy" aria-hidden="true" inert>
        <PassageHead input={input} />
        <PassageText passage={passage} />
      </div>
      <div ref={track} className="sx-leaf-track" style={{ height: cut?.height }}>
        {cut && [at - 1, at, at + 1].filter(n => n >= 0 && n < leaves).map(n => {
          const pages = Array.from({ length: side }, (_, i) => n * side + i)
          return (
            <div
              key={n} className="sx-leaf" data-open={n === at ? '' : undefined} data-testid={n === at ? 'passage-leaf' : undefined}
              style={{ left: `${(n - at) * 100}%` }} inert={n !== at} aria-hidden={n !== at || undefined}
              role="group" tabIndex={-1} aria-label={leaves > 1 ? `Page ${placeSaid({ first, last, of: starts.length } as Opened)}` : 'Passage'}
            >
              {pages.map(p => (
                <div key={p} className="sx-passage-text sx-leaf-page" data-long={cut.long.has(starts[p]!) ? '' : undefined}>
                  {p === 0 ? <PassageHead input={input} height={cut.head} /> : null}
                  {p < starts.length ? <PassageText passage={passage} from={starts[p]} to={starts[p + 1]} marked={marked} /> : null}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
