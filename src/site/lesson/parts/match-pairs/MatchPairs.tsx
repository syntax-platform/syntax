// Join each thing on the left to its partner on the right. The left pieces have a socket and the right ones a knob, so
// their shape says that they fit. Joined, the two click together and are one block in the middle of the page.
//   pointer or finger  pick a piece up and put it to one on the other side. Pull a joined one away to part it.
//   press              press one, then its partner. Press a joined tile to part it and choose again.
//   keyboard           the arrow keys go between tiles, Enter presses, Delete parts, Escape lets go of a choice.
import { useEscape } from '../../../core/escape'
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { pairToldOf, shuffled, type MatchPairsInput, type PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { canScroll, useDrag } from '../core/drag'
import { stacked } from '../core/fractions'
import { useGlad } from '../core/glad'
import { OpenAnswer, useLongAnswers } from '../core/LongAnswers'
import { Question } from '../core/Question'
import { Sign } from '../core/Sign'
import { useSlide } from '../core/slide'
import { plain, spoken } from '@syntax-platform/course/parts/core/text'
import { seedOf } from '../questions/seed'
import { useHeldPiece, type Point } from './hand'
import '../choose-many/pieces.css'
import './match-pairs.css'

type Side = 'left' | 'right'
type Links = Record<string, string>
interface End { side: Side; id: string }
interface Place extends End { left: number; right: number; top: number; bottom: number }

/** How far from its place beside a partner a piece starts to be drawn in, and how much further it is held. */
const REACH = 48
const HOLD = 20
/** The lines a piece may have before it is cut. */
const LINES = { phone: 4, desk: 3 }
/** How far a joined piece lies over its partner, so no light shows between them. */
const SEAM = 1
/** How the halves come together and apart: quick where they meet, so they are seen to click. */
const JOIN = 'cubic-bezier(.45, .05, .55, 1)'
/** Right: the pairs turn one after another, and the last one starts this many milliseconds after the first. */
const TURNS = 210
const same = (a: End | null, b: End | null) => a?.side === b?.side && a?.id === b?.id

/** The right sides, each joined one opposite its partner. */
function standing(before: string[], lefts: string[], links: Links): string[] {
  const next = [...before]
  lefts.forEach((left, row) => {
    const from = next.indexOf(links[left] ?? '')
    if (from < 0 || from === row) return
    next[from] = next[row]!
    next[row] = links[left]!
  })
  return next
}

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
  /** The reply is about this pair, so it is the one that stands out. */
  const told = evaluation === 'incorrect-retry' ? pairToldOf(input, links) : undefined
  const kept: Links = evaluation === 'incorrect-retry' ? Object.fromEntries(Object.entries(links).filter(([left, right]) => left === right)) : links

  const words = useMemo(() => new Map(input.pairs.map(pair => [pair.id, pair])), [input])
  const lefts = input.pairs.map(pair => pair.id)
  // Where the right sides stand. It is only ever changed by swapping, so nothing moves that need not.
  const stood = useRef<string[] | null>(null)
  stood.current ??= shuffled({ items: input.pairs.map(pair => ({ id: pair.id })) }, seedOf(`${page.id}:rights`))
  const rights = standing(stood.current, lefts, links)
  stood.current = rights
  const order = { left: lefts, right: rights }
  const say = ({ side, id }: End) => spoken(words.get(id)![side])
  const leftOf = ({ side, id }: End) => (side === 'left' ? (id in links ? id : undefined) : Object.keys(links).find(left => links[left] === id))
  const partnerOf = (end: End): End | null => {
    const left = leftOf(end)
    return left === undefined ? null : end.side === 'left' ? { side: 'right', id: links[left]! } : { side: 'left', id: left }
  }

  const [armed, setArmed] = useState<End | null>(null)
  const [held, setHeld] = useState<End | null>(null)
  const [over, setOver] = useState<End | null>(null)
  /** The left one of the pair that a press brought together. One that was carried has clicked in the hand. */
  const [met, setMet] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const grid = useRef<HTMLDivElement>(null)
  const hand = useHeldPiece()
  const drag = useDrag()
  const slide = useSlide(grid, '[data-side]', JOIN)
  /** Changing places takes the keyboard off a tile, so it is given back. */
  const focused = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (focused.current?.isConnected && document.activeElement !== focused.current) focused.current.focus({ preventScroll: true })
    focused.current = null
  })

  const write = (value: Links) => setAnswer({ value, evaluation: 'unsubmitted' })
  const part = (end: End) => {
    const left = leftOf(end)
    const next = { ...kept }
    if (left) delete next[left]
    write(next)
  }
  const join = (a: End, b: End, carried = false) => {
    const [left, right] = a.side === 'left' ? [a.id, b.id] : [b.id, a.id]
    setMet(carried ? null : left)
    const next = Object.fromEntries(Object.entries(kept).filter(([l, r]) => l !== left && r !== right))
    next[left] = right
    const rest = input.pairs.length - Object.keys(next).length
    const tile = grid.current?.contains(document.activeElement) ? document.activeElement as HTMLElement : null
    // With every pair joined, the next Enter is Check. On the tile it would take the pair apart.
    if (rest) focused.current = tile
    else tile?.blur()
    write(next)
    setArmed(null)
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

  const start = (event: PointerEvent<HTMLElement>, end: End) => {
    if ((event.target as Element).closest('.sx-answer-open') || closed || locked(leftOf(end))) return
    const root = grid.current!
    const piece = event.currentTarget
    let places: Place[] = []
    let home: Place
    let from: Point = { x: 0, y: 0 }
    let scale = 1
    let gap = 1
    let target: End | null = null
    drag(event, {
      lift(x, y) {
        from = { x, y }
        scale = root.getBoundingClientRect().width / root.offsetWidth || 1
        gap = parseFloat(getComputedStyle(root).columnGap) || 1
        places = [...root.querySelectorAll<HTMLElement>('[data-side]')].map(tile => {
          const { side, id } = tile.dataset as { side: Side; id: string }
          const left = tile.offsetLeft
          const top = tile.offsetTop
          return { side, id, left, right: left + tile.offsetWidth, top, bottom: top + tile.offsetHeight }
        })
        home = places.find(place => same(place, end))!
        places = places.filter(place => place.side !== end.side && !locked(leftOf(place)))
        setArmed(null)
        setHeld(end)
        hand.lift(piece)
        context.cue?.('select')
      },
      move(clientX, clientY, scrolled) {
        const by = { x: (clientX - from.x) / scale, y: (clientY - from.y + scrolled) / scale }
        let best = Infinity
        let next: Place | null = null
        let seat: Point | null = null
        for (const place of places) {
          const beside = {
            x: (end.side === 'right' ? place.right - SEAM - home.left : place.left + SEAM - home.right),
            y: place.top - home.top,
          }
          // Carried right over its partner it has crossed the gap, however far past it the hand is.
          const short = Math.max(0, (by.x - beside.x) * (end.side === 'right' ? 1 : -1))
          const far = Math.hypot(short / gap * REACH * 1.6, by.y - beside.y)
          if (far < best && far < REACH + (same(target, place) ? HOLD : 0)) { best = far; next = place; seat = beside }
        }
        hand.move(by, seat)
        if (same(target, next)) return
        target = next && { side: next.side, id: next.id }
        setOver(target)
        if (target) navigator.vibrate?.(6)
      },
      end(dropped) {
        hand.drop()
        slide.settle()
        setHeld(null)
        setOver(null)
        if (!dropped) return
        if (target) return join(end, target, true)
        const partner = partnerOf(end)
        if (!partner) return
        part(end)
        setSaid(`${say(end)} parted from ${say(partner)}.`)
      },
    }, canScroll(root) ? 'sideways' : 'now')
  }

  useEscape(Boolean(armed), () => { setArmed(null); setSaid('Let go.') })

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-side]')
    if (!tile || (event.target as Element).closest('.sx-answer-open') || event.altKey || event.ctrlKey || event.metaKey) return
    const end = { side: tile.dataset.side as Side, id: tile.dataset.id! }
    const row = order[end.side].indexOf(end.id)
    const go = (side: Side, at: number) => {
      const next = order[side][(at + order[side].length) % order[side].length]!
      grid.current?.querySelector<HTMLElement>(`[data-side="${side}"][data-id="${CSS.escape(next)}"] > .sx-match-press`)?.focus()
    }
    if (event.key === 'ArrowUp') go(end.side, row - 1)
    else if (event.key === 'ArrowDown') go(end.side, row + 1)
    else if (event.key === 'ArrowLeft') go('left', row)
    else if (event.key === 'ArrowRight') go('right', row)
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

  const long = useLongAnswers({
    answers: useMemo(() => [...stacked(input.pairs.map(pair => pair.left)), ...stacked(input.pairs.map(pair => pair.right))], [input]),
    group: grid,
    lookOf(index) {
      const at = index % input.pairs.length
      return lookOf({ side: index === at ? 'left' : 'right', id: input.pairs[at]!.id })
    },
    lines: LINES,
    narrow: true,
  })

  const wide = input.pairs.some(pair => Math.max(plain(pair.left).length, plain(pair.right).length) > 60)
  const longest = Math.max(...input.pairs.flatMap(pair => plain(`${pair.left} ${pair.right}`).split(/\s+/)).map(word => word.length))
  const glad = useGlad(evaluation === 'correct')
  const reaching = held ?? armed
  const tile = (end: End, row: number) => {
    const look = lookOf(end)
    const partner = partnerOf(end)
    const done = closed || locked(leftOf(end))
    const index = lefts.indexOf(end.id) + (end.side === 'left' ? 0 : lefts.length)
    const cut = long.isCut(index)
    const verdict = look === 'right' ? ', right' : look === 'shown' ? ', the answer' : look !== 'again' ? '' : leftOf(end) === told ? ', not right, and the reply is about it' : ', not right either'
    return (
      <div
        key={end.id}
        className="sx-match-side sx-solid"
        style={{ gridColumn: end.side === 'left' ? 1 : 2, gridRow: row + 1, '--row': row } as CSSProperties}
        data-side={end.side}
        data-id={end.id}
        data-look={look}
        data-armed={same(armed, end) || undefined}
        data-held={same(held, end) || undefined}
        data-joined={!!partner || undefined}
        data-aside={(look === 'again' && leftOf(end) !== told) || undefined}
        data-apart={(partner && same(held, partner)) || undefined}
        data-met={(met !== null && leftOf(end) === met) || undefined}
        data-over={same(over, end) || undefined}
        data-aim={(reaching && reaching.side !== end.side && !done) || undefined}
        data-cut={cut || undefined}
        aria-disabled={done || undefined}
        onPointerDown={event => start(event, end)}
      >
        <span className="sx-match-bit" aria-hidden="true" />
        <button
          type="button"
          className="sx-match-press"
          data-look={look}
          data-testid={`match-${end.side}-${end.id}`}
          aria-pressed={same(armed, end)}
          aria-disabled={done || undefined}
          aria-label={`${say(end)}${partner ? `, joined to ${say(partner)}` : ''}${partner ? verdict : ''}`}
          onClick={() => press(end)}
        >
          <span className="sx-match-words" data-answer={index}>{long.words(index)}</span>
        </button>
        {cut ? <OpenAnswer onOpen={() => long.open(index)} /> : null}
        {/* One sign for each pair, on the joint: the pair is what was right or not, never each half of it. */}
        {(judged || locked(leftOf(end))) && partner && end.side === 'right' ? <Sign of={look === 'again' ? 'cross' : 'tick'} /> : null}
      </div>
    )
  }

  return (
    <div className="sx-match sx-lesson-group" data-testid="page-match-pairs">
      <Question text={input.prompt} />
      <div className="sx-match-grid sx-part" ref={grid} data-wide={wide || undefined} style={{ ...glad, '--longest': longest, '--step': `${Math.round(TURNS / Math.max(1, input.pairs.length - 1))}ms` } as CSSProperties} data-holding={held ? '' : undefined} data-done={evaluation === 'correct' || undefined} onKeyDown={onKeyDown}>
        <div className="sx-match-col" role="group" aria-label="Left side">{order.left.map((id, row) => tile({ side: 'left', id }, row))}</div>
        <div className="sx-match-col" role="group" aria-label="Right side">{order.right.map((id, row) => tile({ side: 'right', id }, row))}</div>
      </div>
      {long.window}
      <p className="sx-page-said" role="status" aria-live="polite">{judged ? '' : said}</p>
    </div>
  )
}
