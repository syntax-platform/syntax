// Build an answer from tiles: how it is drawn. The rules are in declaration.ts; nothing here decides
// anything. Every way of working ends in one of the kind's four actions.
//
// Three ways in, all the same underneath:
//   pointer or finger  press a tile and it goes to the space marked as next; press a space to
//                      choose it, or to take its tile out; or drag a tile onto a space, between
//                      spaces, or out of the line.
//   keyboard           every tile and every space is a button. Enter does what a press does. On a
//                      tile in the line the arrow keys move it, Delete takes it out, and a digit
//                      sends a tile straight to that space.
//   screen reader      each button says what it holds and where the next tile will go, and each
//                      move is said in a status line.
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { isSettled } from '@syntax-platform/course/parts/core/contract'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useDrag } from '../core/drag'
import { Cross, Tick } from '../core/Marks'
import { Tex } from '../core/Rich'
import { mathsInWords } from '@syntax-platform/course/parts/core/say-maths'
import type { ViewProps } from '../core/view'
import { entryOf, freeTiles, says, shapeOf, tileId } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { BuildFromTilesInput, TilesState } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import { wrapGroups } from './line-breaks'

type Q = BuildFromTilesInput
/** Where a tile is picked up from: the tray, or a space by its index. */
type From = number | 'tray'
interface Carry { id: string; from: From; w: number; h: number }

/** How far outside a space its pull is still felt. */
const REACH = 26

/** Setting maths is slow, so a face is only set again when it says something else. */
const Fixed = memo(function Fixed({ latex }: { latex: string }) {
  return <span className="sx-tiles-fixed"><Tex latex={latex} /></span>
})
const Face = memo(function Face({ latex, live }: { latex: string; live?: boolean }) {
  return <span className="sx-tile-face" data-live={live ? '' : undefined}><Tex latex={latex} /></span>
})

const MARK_WORDS: Record<string, string> = { none: '', tried: ', already checked and not right', wrong: ', not right', right: ', right', answer: ', the answer' }
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export function TilesView({ input: q, state, standing, act }: ViewProps<Q, TilesState>) {
  const shape = useMemo(() => shapeOf(q.line, q.equalTo ?? null), [q.line, q.equalTo])
  const sorts = useMemo(() => [...new Set(q.tiles)], [q.tiles])
  const groups = useMemo(() => wrapGroups(shape.fixed), [shape])
  const n = shape.spaces
  const locked = isSettled(standing) || standing === 'checking'
  // Once a verdict is on the page, the player says it. The last move is no longer news.
  const judged = standing !== 'working'
  const mark = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : standing === 'shown' ? 'answer' : entryOf(q, state).at === 'tried' ? 'tried' : 'none'
  const free = freeTiles(q, state)

  const [chosen, setChosen] = useState<number | null>(null)
  const [said, setSaid] = useState({ text: '', turn: 0 })
  const [carry, setCarry] = useState<Carry | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const spaceEls = useRef<(HTMLButtonElement | null)[]>([])
  const trayEls = useRef(new Map<string, HTMLButtonElement>())
  const carried = useRef<HTMLSpanElement>(null)
  /** Where the tile in the hand is, for the first drawing of it. */
  const hand = useRef('')
  const drag = useDrag()
  /** Tiles that should be seen to travel after the next drawing: where to, and where from. */
  const flights = useRef<{ to: string; from: DOMRect }[]>([])

  // The space the next pressed tile goes to: the one chosen, or the first empty one.
  const next = locked ? -1 : chosen !== null && state.spaces[chosen] === null ? chosen : state.spaces.indexOf(null)
  const word = (id: string | null) => mathsInWords(says(q, id) ?? '')
  const say = (text: string) => setSaid(s => ({ text, turn: s.turn + 1 }))

  const rectOf = (from: From, id: string) => (from === 'tray' ? trayEls.current.get(id) : spaceEls.current[from])?.getBoundingClientRect()
  const fly = (to: string, from: DOMRect | undefined) => { if (from) flights.current.push({ to, from }) }

  useLayoutEffect(() => {
    const list = flights.current
    flights.current = []
    if (!list.length || prefersReducedMotion()) return
    for (const { to, from } of list) {
      const el = to.startsWith('space:') ? spaceEls.current[Number(to.slice(6))] : trayEls.current.get(to.slice(5))
      const tile = el?.querySelector<HTMLElement>('.sx-tile-face[data-live]')
      if (!tile || typeof tile.animate !== 'function') continue
      const now = tile.getBoundingClientRect()
      const dx = from.left + from.width / 2 - (now.left + now.width / 2)
      const dy = from.top + from.height / 2 - (now.top + now.height / 2)
      if (Math.abs(dx) + Math.abs(dy) < 2) continue
      el!.style.zIndex = '3'
      const flight = tile.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 190, easing: 'cubic-bezier(.22, 1, .36, 1)' })
      flight.onfinish = flight.oncancel = () => { el!.style.zIndex = '' }
    }
  })

  // ---- The four actions, each said aloud and each with its tile seen to travel ----------------

  const place = (id: string, at: number, from?: DOMRect) => {
    if (locked) return
    if (at < 0) return say('Every space is full. Take a tile out first.')
    const there = state.spaces[at] ?? null
    fly(`space:${at}`, from ?? rectOf('tray', id))
    if (there && q.copies === 'one') fly(`tray:${there}`, rectOf(at, there))
    act({ action: 'place', tile: id, space: String(at + 1) })
    setChosen(null)
    const left = state.spaces.filter((s, i) => s === null && i !== at).length
    say(`${word(id)} in space ${at + 1}. ${left ? `${plural(left, 'space')} left.` : 'Every space is full.'}`)
  }
  const takeOut = (at: number, from?: DOMRect) => {
    const id = state.spaces[at] ?? null
    if (locked || !id) return
    if (q.copies === 'one') fly(`tray:${id}`, from ?? rectOf(at, id))
    act({ action: 'take-out', space: String(at + 1) })
    setChosen(at)
    say(`${word(id)} taken out of space ${at + 1}.`)
  }
  const move = (from: number, to: number, fromRect?: DOMRect) => {
    const id = state.spaces[from] ?? null
    if (locked || !id || to < 0 || to >= n) return false
    if (from === to) {
      fly(`space:${to}`, fromRect) // Put back where it came from.
      return false
    }
    const other = state.spaces[to] ?? null
    fly(`space:${to}`, fromRect ?? rectOf(from, id))
    if (other) fly(`space:${from}`, rectOf(to, other))
    act({ action: 'move', from: String(from + 1), to: String(to + 1) })
    setChosen(null)
    say(other ? `${word(id)} and ${word(other)} changed places.` : `${word(id)} moved to space ${to + 1}.`)
    return true
  }
  const pressSpace = (at: number) => {
    if (locked) return
    if (state.spaces[at]) return takeOut(at)
    const now = chosen === at ? null : at
    setChosen(now)
    say(now === null ? `Space ${at + 1} is no longer chosen.` : `Space ${at + 1} chosen. Pick a tile.`)
  }
  const clear = () => {
    if (locked || !state.spaces.some(Boolean)) return
    act({ action: 'clear' })
    setChosen(null)
    say('Every space is empty.')
  }

  // ---- Dragging ------------------------------------------------------------------------------

  const start = (e: React.PointerEvent<HTMLElement>, id: string, from: From) => {
    if (locked) return
    const pressed = e.currentTarget
    let box = new DOMRect()
    let home = new DOMRect()
    let grab = { x: 0, y: 0 }
    let spaces: (DOMRect | undefined)[] = []
    let now = new DOMRect()
    let target: number | null = null
    drag(e, {
      lift(x, y) {
        box = root.current!.getBoundingClientRect()
        home = (pressed.querySelector('.sx-tile-face[data-live]') ?? pressed).getBoundingClientRect()
        grab = { x: x - home.left, y: y - home.top }
        now = home
        spaces = spaceEls.current.map(el => el?.getBoundingClientRect())
        hand.current = `translate3d(${home.left - box.left}px, ${home.top - box.top}px, 0)`
        setCarry({ id, from, w: home.width, h: home.height })
        navigator.vibrate?.(8)
      },
      move(x, y, scrolled) {
        const left = x - grab.x
        const top = y - grab.y + scrolled
        const middle = { x: left + home.width / 2, y: top + home.height / 2 }
        let next: number | null = null
        let nearest = Infinity
        spaces.forEach((r, i) => {
          // The space it is already drawn to holds on a little longer, so it does not flicker between two.
          const reach = REACH + (i === target ? 8 : 0)
          if (!r || middle.x < r.left - reach || middle.x > r.right + reach || middle.y < r.top - reach || middle.y > r.bottom + reach) return
          const far = Math.hypot(middle.x - (r.left + r.width / 2), middle.y - (r.top + r.height / 2))
          if (far < nearest) { nearest = far; next = i }
        })
        now = new DOMRect(left, top - scrolled, home.width, home.height)
        hand.current = `translate3d(${left - box.left}px, ${top - box.top}px, 0)`
        if (carried.current) carried.current.style.transform = hand.current
        if (next !== target) setOver(target = next)
      },
      end(dropped) {
        setCarry(null)
        setOver(null)
        if (dropped && target !== null) {
          if (from === 'tray') place(id, target, now)
          else move(from, target, now)
        } else if (dropped && from !== 'tray') takeOut(from, now)
        else fly(from === 'tray' ? `tray:${id}` : `space:${from}`, now) // Let go over nothing: the tile goes home.
      },
    })
  }

  // ---- Keys ----------------------------------------------------------------------------------

  const digitOf = (e: React.KeyboardEvent) => (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key) && Number(e.key) <= n ? Number(e.key) - 1 : -1)
  const onTileKey = (e: React.KeyboardEvent, id: string) => {
    const to = digitOf(e)
    if (to < 0 || locked) return
    e.preventDefault()
    place(id, to)
  }
  const onSpaceKey = (e: React.KeyboardEvent, at: number) => {
    if (locked || !state.spaces[at]) return
    const to = e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : digitOf(e)
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      takeOut(at)
    } else if (to >= 0 && to < n && (e.key.startsWith('Arrow') || to !== at)) {
      e.preventDefault()
      if (move(at, to)) spaceEls.current[to]?.focus()
    }
  }

  // ---- The drawing ---------------------------------------------------------------------------

  const lineInWords = shape.fixed
    .map((piece, i) => {
      const id = state.spaces[i] ?? null
      const space = i < n ? ` space ${i + 1}${id ? `, ${word(id)},` : ', empty,'} ` : ''
      return `${mathsInWords(piece)}${space}`
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/,$/, '')
  const anyPlaced = state.spaces.some(Boolean)

  return (
    <div ref={root} className="sx-tiles" role="group" aria-label="Build the line from the tiles" data-mark={mark} data-carrying={carry ? '' : undefined}>
      <p className="sx-sr">
        The line{MARK_WORDS[mark]}: {lineInWords}. {locked ? '' : 'Press a tile to put it in the next empty space. Press a space to choose it, or to take its tile out. On a tile in the line, the arrow keys move it.'}
      </p>

      <div className="sx-tiles-line" role="group" aria-label="The line">
        {/* Right and wrong are never told by colour alone: the line carries a tick or a cross as well. */}
        {(mark === 'right' || mark === 'answer' || mark === 'wrong') && <span className="sx-tiles-mark" aria-hidden="true">{mark === 'wrong' ? <Cross /> : <Tick />}</span>}
        {/* Each group stays together when the line wraps: the line breaks before a sign, never between a space and what it multiplies. */}
        {groups.map((group, g) => (
          <span className="sx-tiles-step" key={g}>
            {group.map((item, k) => {
              if (item.kind === 'maths') return <Fixed key={k} latex={item.latex} />
              const i = item.index
              const held = state.spaces[i] ?? null
              // A tile being carried has left its space for now.
              const id = carry && carry.from === i ? null : held
              return (
                <button
                  type="button"
                  className="sx-space"
                  key={k}
                  ref={el => { spaceEls.current[i] = el }}
                  data-space={i + 1}
                  data-holds={id ? '' : undefined}
                  data-next={i === next && !carry ? '' : undefined}
                  data-over={over === i ? '' : undefined}
                  disabled={locked}
                  aria-label={`Space ${i + 1} of ${n}, ${held ? word(held) : 'empty'}${i === next ? ', the next tile goes here' : ''}`}
                  onClick={() => pressSpace(i)}
                  onKeyDown={e => onSpaceKey(e, i)}
                  onPointerDown={e => { if (held) start(e, held, i) }}
                >
                  {/* Every tile, unseen, in the same cell: a space is as wide as the widest tile, so the line never shifts. */}
                  <span className="sx-space-room" aria-hidden="true">
                    {sorts.map(text => <Face key={text} latex={text} />)}
                  </span>
                  {id && <Face latex={says(q, id) ?? ''} live />}
                </button>
              )
            })}
          </span>
        ))}
      </div>

      <div className="sx-tiles-tray" role="group" aria-label="Tiles">
        {q.tiles.map((text, i) => {
          const id = tileId(i)
          const where = q.copies === 'one' ? state.spaces.indexOf(id) : -1
          const away = where >= 0 || (q.copies === 'one' && carry?.id === id && carry.from === 'tray')
          return (
            <button
              type="button"
              className="sx-tile"
              key={id}
              ref={el => { if (el) trayEls.current.set(id, el); else trayEls.current.delete(id) }}
              data-tile={id}
              data-away={away ? '' : undefined}
              disabled={locked}
              aria-label={where >= 0 ? `${word(id)}, in space ${where + 1}. Press to take it back.` : word(id)}
              onClick={() => {
                if (where >= 0) takeOut(where)
                else if (free.includes(id)) place(id, next)
              }}
              onKeyDown={e => { if (where < 0) onTileKey(e, id) }}
              onPointerDown={e => { if (where < 0) start(e, id, 'tray') }}
            >
              <Face latex={text} live />
            </button>
          )
        })}
      </div>

      <div className="sx-tiles-foot">
        <button type="button" className="sx-tiles-clear" disabled={locked} aria-disabled={!anyPlaced || undefined} onClick={clear}>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 4.5 4 8l3.5 3.5M4.5 8h7.2a3.8 3.8 0 0 1 0 7.6H8.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Clear
        </button>
      </div>

      {carry && (
        <span ref={carried} className="sx-tile sx-tile-carried" aria-hidden="true" style={{ transform: hand.current, width: carry.w, height: carry.h }}>
          <Face latex={says(q, carry.id) ?? ''} live />
        </span>
      )}

      {/* What just happened, said to a screen reader. A turn that repeats the same words is still said. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? ' ' : ''}`}</p>
    </div>
  )
}
