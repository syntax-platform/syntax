// Join each thing on the left to its partner on the right. Every tile stays where it is; only the wires change.
//   pointer or finger  drag from any tile to one on the other side. Drag a joined tile into the open to part it.
//   press              press one, then its partner. Press a joined tile to part it and choose again.
//   keyboard           the arrow keys go between tiles, Enter presses, Delete parts, Escape lets go of a choice.
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { shuffled, type MatchPairsInput, type PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { useDrag } from '../core/drag'
import { Rich } from '../core/Rich'
import { Sign } from '../core/Sign'
import { spoken } from '../core/text'
import { seedOf } from '../questions/seed'
import { useHeldWire, wirePath, type Point } from './wire'
import './match-pairs.css'

type Side = 'left' | 'right'
type Links = Record<string, string>
interface End { side: Side; id: string }
interface Place extends End { port: Point; left: number; right: number; top: number; bottom: number }

/** How near the end of a wire must come to a port before it is drawn in. */
const REACH = 40
const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')
const same = (a: End | null, b: End | null) => a?.side === b?.side && a?.id === b?.id

export function MatchPairsPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as MatchPairsInput
  const { answer, setAnswer, tried } = context
  const { evaluation } = answer
  const closed = evaluation === 'correct' || evaluation === 'revealed'
  const judged = closed || evaluation === 'incorrect-retry'
  const links: Links = evaluation === 'revealed'
    ? Object.fromEntries(input.pairs.map(pair => [pair.id, pair.id]))
    : (answer.value as Links | undefined) ?? {}
  // A pair that was right when it was checked stays joined, so only what is left to find can move.
  const lastTry = tried?.at(-1) as Links | undefined
  const locked = (left: string | undefined) => !!left && links[left] === left && (evaluation === 'incorrect-retry' || lastTry?.[left] === left)
  const kept: Links = evaluation === 'incorrect-retry' ? Object.fromEntries(Object.entries(links).filter(([left, right]) => left === right)) : links

  const words = useMemo(() => new Map(input.pairs.map(pair => [pair.id, pair])), [input])
  const rights = useMemo(
    () => shuffled({ items: input.pairs.map(pair => ({ id: pair.id })) }, seedOf(`${page.id}:rights`)),
    [input, page.id],
  )
  const order = { left: input.pairs.map(pair => pair.id), right: rights }
  const say = ({ side, id }: End) => spoken(words.get(id)![side])
  const leftOf = ({ side, id }: End) => (side === 'left' ? (id in links ? id : undefined) : Object.keys(links).find(left => links[left] === id))
  const partnerOf = (end: End): End | null => {
    const left = leftOf(end)
    return left === undefined ? null : end.side === 'left' ? { side: 'right', id: links[left]! } : { side: 'left', id: left }
  }

  const [armed, setArmed] = useState<End | null>(null)
  const [held, setHeld] = useState<End | null>(null)
  const [over, setOver] = useState<End | null>(null)
  const [near, setNear] = useState<End | null>(null)
  const [said, setSaid] = useState('')
  const [ports, setPorts] = useState<Record<string, Point>>({})
  const grid = useRef<HTMLDivElement>(null)
  const wire = useRef<SVGGElement>(null)
  const hand = useHeldWire(wire)
  const drag = useDrag()

  useLayoutEffect(() => {
    const root = grid.current
    if (!root) return
    const measure = () => {
      const next: Record<string, Point> = {}
      for (const tile of root.querySelectorAll<HTMLElement>('[data-side]')) {
        const { side, id } = tile.dataset as { side: Side; id: string }
        next[`${side}:${id}`] = { x: tile.offsetLeft + (side === 'left' ? tile.offsetWidth : 0), y: tile.offsetTop + tile.offsetHeight / 2 }
      }
      setPorts(before => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(root)
    return () => watch.disconnect()
  }, [page.id])

  const write = (value: Links) => setAnswer({ value, evaluation: 'unsubmitted' })
  const part = (end: End) => {
    const left = leftOf(end)
    const next = { ...kept }
    if (left) delete next[left]
    write(next)
  }
  const join = (a: End, b: End) => {
    const [left, right] = a.side === 'left' ? [a.id, b.id] : [b.id, a.id]
    const next = Object.fromEntries(Object.entries(kept).filter(([l, r]) => l !== left && r !== right))
    next[left] = right
    write(next)
    setArmed(null)
    const rest = input.pairs.length - Object.keys(next).length
    setSaid(`${say({ side: 'left', id: left })} joined to ${say({ side: 'right', id: right })}. ${rest ? `${rest} left.` : 'All joined.'}`)
    context.cue?.('select')
  }
  const press = (end: End) => {
    if (closed || locked(leftOf(end))) return
    if (armed && armed.side !== end.side) return join(armed, end)
    if (same(armed, end)) {
      setArmed(null)
      return setSaid('Let go.')
    }
    const partner = partnerOf(end)
    if (partner) part(end)
    else if (evaluation === 'incorrect-retry') write(kept)
    setArmed(end)
    setSaid(`${partner ? `Parted from ${say(partner)}. ` : ''}${say(end)} chosen. Now press its partner.`)
    context.cue?.('select')
  }

  const start = (event: PointerEvent<HTMLButtonElement>, end: End) => {
    if (closed || locked(leftOf(end))) return
    const root = grid.current!
    let places: Place[] = []
    let from: Place | undefined
    let box = root.getBoundingClientRect()
    let scale = 1
    let target: End | null = null
    drag(event, {
      lift() {
        box = root.getBoundingClientRect()
        scale = box.width / root.offsetWidth || 1
        places = [...root.querySelectorAll<HTMLElement>('[data-side]')].map(tile => {
          const { side, id } = tile.dataset as { side: Side; id: string }
          const left = tile.offsetLeft
          const right = left + tile.offsetWidth
          const top = tile.offsetTop
          const bottom = top + tile.offsetHeight
          return { side, id, left, right, top, bottom, port: { x: side === 'left' ? right : left, y: (top + bottom) / 2 } }
        })
        from = places.find(place => same(place, end))
        places = places.filter(place => place.side !== end.side && !locked(leftOf(place)))
        setArmed(null)
        setHeld(end)
        if (from) hand.lift(from.port, end.side === 'left')
      },
      move(clientX, clientY, scrolled) {
        const at = { x: (clientX - box.left) / scale, y: (clientY - box.top + scrolled) / scale }
        let best = Infinity
        let next: Place | null = null
        for (const place of places) {
          const inside = at.x > place.left - 10 && at.x < place.right + 10 && at.y > place.top - 5 && at.y < place.bottom + 5
          const far = Math.hypot(at.x - place.port.x, at.y - place.port.y)
          // The one it already holds has a little more reach, so it does not flicker between two.
          const reach = inside ? 0 : far < REACH + (same(target, place) ? 16 : 0) ? far : Infinity
          if (reach < best) { best = reach; next = place }
        }
        hand.move(at, next?.port ?? null)
        if (same(target, next)) return
        target = next && { side: next.side, id: next.id }
        setOver(target)
        if (target) navigator.vibrate?.(6)
      },
      end(dropped) {
        setHeld(null)
        setOver(null)
        hand.drop(dropped && !!target)
        if (!dropped) return
        if (target) return join(end, target)
        const partner = partnerOf(end)
        if (!partner) return
        part(end)
        setSaid(`${say(end)} parted from ${say(partner)}.`)
      },
    }, (event.target as Element).closest('.sx-match-port') ? 'now' : 'sideways')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-side]')
    if (!tile || event.altKey || event.ctrlKey || event.metaKey) return
    const end = { side: tile.dataset.side as Side, id: tile.dataset.id! }
    const row = order[end.side].indexOf(end.id)
    const go = (side: Side, at: number) => {
      const next = order[side][(at + order[side].length) % order[side].length]!
      grid.current?.querySelector<HTMLElement>(`[data-side="${side}"][data-id="${CSS.escape(next)}"]`)?.focus()
    }
    if (event.key === 'ArrowUp') go(end.side, row - 1)
    else if (event.key === 'ArrowDown') go(end.side, row + 1)
    else if (event.key === 'ArrowLeft') go('left', row)
    else if (event.key === 'ArrowRight') go('right', row)
    else if (event.key === 'Escape' && armed) { setArmed(null); setSaid('Let go.') }
    else if ((event.key === 'Delete' || event.key === 'Backspace') && !closed) {
      const partner = partnerOf(end)
      if (partner && !locked(leftOf(end))) { part(end); setSaid(`${say(end)} parted from ${say(partner)}.`) }
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  const lookOf = (end: End): TileLook | undefined => {
    if (evaluation === 'correct') return 'right'
    if (evaluation === 'revealed') return 'shown'
    const left = leftOf(end)
    if (locked(left)) return 'right'
    if (same(armed, end) || same(held, end) || same(over, end)) return 'picked'
    if (evaluation === 'incorrect-retry') return left ? 'again' : undefined
    return left ? 'picked' : undefined
  }

  const reaching = held ?? armed
  const tile = (end: End, row: number) => {
    const look = lookOf(end)
    const partner = partnerOf(end)
    const done = closed || locked(leftOf(end))
    const verdict = look === 'right' ? ', right' : look === 'shown' ? ', the answer' : look === 'again' ? ', not this one' : ''
    return (
      <button
        key={end.id}
        type="button"
        className="sx-match-side sx-key-tile"
        style={{ gridColumn: end.side === 'left' ? 1 : 2, gridRow: row + 1 }}
        data-side={end.side}
        data-id={end.id}
        data-look={look}
        data-armed={same(armed, end) || undefined}
        data-joined={!!partner || undefined}
        data-over={same(over, end) || undefined}
        data-aim={(reaching && reaching.side !== end.side && !done) || undefined}
        data-testid={`match-${end.side}-${end.id}`}
        aria-pressed={same(armed, end)}
        aria-disabled={done || undefined}
        aria-label={`${say(end)}${partner ? `, joined to ${say(partner)}` : ''}${partner ? verdict : ''}`}
        onClick={() => press(end)}
        onPointerDown={event => start(event, end)}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setNear(end) }}
        onPointerLeave={() => setNear(null)}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setNear(end) }}
        onBlur={() => setNear(null)}
      >
        <span className="sx-match-words"><Rich text={words.get(end.id)![end.side]} /></span>
        <span className="sx-match-port" aria-hidden="true" />
        {look === 'right' || look === 'shown' ? <Sign of="tick" /> : look === 'again' ? <Sign of="cross" /> : null}
      </button>
    )
  }

  const nearLeft = near && !held ? leftOf(near) : undefined
  return (
    <div className="sx-match sx-part" data-testid="page-match-pairs">
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <div className="sx-match-grid" ref={grid} data-holding={held ? '' : undefined} onKeyDown={onKeyDown}>
        <svg className="sx-match-wires" aria-hidden="true">
          {Object.entries(links).map(([left, right]) => {
            const from = ports[`left:${left}`]
            const to = ports[`right:${right}`]
            if (!from || !to || (held && (held.side === 'left' ? held.id === left : held.id === right))) return null
            const path = wirePath(from, to, true)
            const look = lookOf({ side: 'left', id: left })
            return (
              <g key={`${left}:${right}`} data-testid={`match-wire-${left}`} data-to={right} data-look={look} data-back={(nearLeft && nearLeft !== left) || undefined}>
                <path className="sx-match-case" d={path} />
                <path className="sx-match-wire" d={path} />
              </g>
            )
          })}
        </svg>
        <div className="sx-match-col" role="group" aria-label="Left side">{order.left.map((id, row) => tile({ side: 'left', id }, row))}</div>
        <div className="sx-match-col" role="group" aria-label="Right side">{order.right.map((id, row) => tile({ side: 'right', id }, row))}</div>
        <svg className="sx-match-wires sx-match-hand" aria-hidden="true">
          <g ref={wire} visibility="hidden">
            <path className="sx-match-case" />
            <path className="sx-match-wire" />
            <circle r="7" />
          </g>
        </svg>
      </div>
      <p className="sx-page-said" role="status" aria-live="polite">{judged ? '' : said}</p>
    </div>
  )
}
