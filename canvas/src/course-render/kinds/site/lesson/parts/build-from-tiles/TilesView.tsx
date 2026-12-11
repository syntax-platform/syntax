// Copied from syntax src/site/lesson/parts/build-from-tiles/TilesView.tsx for the Canvas course renderer. Keep it identical to its source.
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
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { isSettled } from '../core/contract'
import { Cross, Tick } from '../core/Marks'
import { Tex } from '../core/Rich'
import { mathsInWords } from '../core/say-maths'
import type { ViewProps } from '../core/view'
import { entryOf, freeTiles, says, shapeOf, tileId } from './declaration'
import type { BuildFromTilesInput, TilesState } from './declaration'
import { wrapGroups } from './line-breaks'

type Q = BuildFromTilesInput
/** Where a tile is picked up from: the tray, or a space by its index. */
type From = number | 'tray'
interface Carry { id: string; from: From; x: number; y: number; w: number; h: number; over: number | null }
interface Drag { id: string; from: From; pointer: number; x0: number; y0: number; dx: number; dy: number; w: number; h: number; moving: boolean }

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
  const [carry, setCarryState] = useState<Carry | null>(null)
  const carryNow = useRef<Carry | null>(null)
  const setCarry = (c: Carry | null) => { carryNow.current = c; setCarryState(c) }
  const root = useRef<HTMLDivElement>(null)
  const spaceEls = useRef<(HTMLButtonElement | null)[]>([])
  const trayEls = useRef(new Map<string, HTMLButtonElement>())
  const drag = useRef<Drag | null>(null)
  const droppedAt = useRef(-1)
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
    if (!list.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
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
    if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return
    const r = e.currentTarget.getBoundingClientRect()
    drag.current = { id, from, pointer: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, moving: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* A pointer that is already gone cannot be held. */ }
  }
  /** The space a tile is over, by the tile's middle, with a little room around each space. */
  const spaceUnder = (x: number, y: number): number | null => {
    let best: number | null = null
    let nearest = Infinity
    spaceEls.current.forEach((el, i) => {
      if (!el) return
      const r = el.getBoundingClientRect()
      if (x < r.left - 14 || x > r.right + 14 || y < r.top - 14 || y > r.bottom + 14) return
      const far = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2))
      if (far < nearest) { nearest = far; best = i }
    })
    return best
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointer) return
    if (!d.moving) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return
      d.moving = true
    }
    const box = root.current!.getBoundingClientRect()
    const left = e.clientX - d.dx
    const top = e.clientY - d.dy
    setCarry({ id: d.id, from: d.from, x: left - box.left, y: top - box.top, w: d.w, h: d.h, over: spaceUnder(left + d.w / 2, top + d.h / 2) })
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointer) return
    drag.current = null
    const c = carryNow.current
    if (!d.moving || !c) return // A press with no travel is a press: the click does the work.
    droppedAt.current = e.timeStamp
    setCarry(null)
    const box = root.current!.getBoundingClientRect()
    const from = new DOMRect(box.left + c.x, box.top + c.y, c.w, c.h)
    if (c.over !== null) {
      if (d.from === 'tray') place(d.id, c.over, from)
      else move(d.from, c.over, from)
    } else if (d.from !== 'tray') takeOut(d.from, from)
    else fly(`tray:${d.id}`, from) // Let go over nothing: the tile goes home.
  }
  const onCancel = () => { drag.current = null; setCarry(null) }
  /** The click that follows a drop belongs to the drop. */
  const afterDrop = (e: React.MouseEvent) => e.timeStamp - droppedAt.current < 80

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
    <div ref={root} className="sx-tiles" role="group" aria-label="Build the line from the tiles" data-mark={mark} data-carrying={carry ? '' : undefined} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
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
              if (item.kind === 'maths') return <span className="sx-tiles-fixed" key={k}><Tex latex={item.latex} /></span>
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
                  data-over={carry?.over === i ? '' : undefined}
                  disabled={locked}
                  aria-label={`Space ${i + 1} of ${n}, ${held ? word(held) : 'empty'}${i === next ? ', the next tile goes here' : ''}`}
                  onClick={e => { if (!afterDrop(e)) pressSpace(i) }}
                  onKeyDown={e => onSpaceKey(e, i)}
                  onPointerDown={e => { if (held) start(e, held, i) }}
                >
                  {/* Every tile, unseen, in the same cell: a space is as wide as the widest tile, so the line never shifts. */}
                  <span className="sx-space-room" aria-hidden="true">
                    {sorts.map(text => <span className="sx-tile-face" key={text}><Tex latex={text} /></span>)}
                  </span>
                  {id && <span className="sx-tile-face" data-live=""><Tex latex={says(q, id) ?? ''} /></span>}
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
              onClick={e => {
                if (afterDrop(e)) return
                if (where >= 0) takeOut(where)
                else if (free.includes(id)) place(id, next)
              }}
              onKeyDown={e => { if (where < 0) onTileKey(e, id) }}
              onPointerDown={e => { if (where < 0) start(e, id, 'tray') }}
            >
              <span className="sx-tile-face" data-live=""><Tex latex={text} /></span>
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
        <span className="sx-tile sx-tile-carried" aria-hidden="true" style={{ transform: `translate(${carry.x}px, ${carry.y}px)`, width: carry.w, height: carry.h }}>
          <span className="sx-tile-face"><Tex latex={says(q, carry.id) ?? ''} /></span>
        </span>
      )}

      {/* What just happened, said to a screen reader. A turn that repeats the same words is still said. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? ' ' : ''}`}</p>
    </div>
  )
}
