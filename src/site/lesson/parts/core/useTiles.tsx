// Tiles picked up and put into spaces, for every page that has them: a line of maths, a line of code, a sentence.
// The page draws its own line and decides nothing; every way of working ends in one of four actions
// (place, take-out, move, clear).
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
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ActionCall } from '@syntax-platform/course/parts/core/contract'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useDrag } from './drag'

/** Where a tile is picked up from: the tray, or a space by its index. */
type From = number | 'tray'
interface Carry { id: string; from: From; w: number; h: number }

/** How far outside a space its pull is still felt. */
const REACH = 26
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export interface TilesInHand {
  /** The tile in each space, by id. */
  spaces: readonly (string | null)[]
  /** Every tile there is, by id, in the order of the tray. */
  tiles: readonly string[]
  /** The one space a tile is for, where each space has tiles of its own. Only those of the open space are shown. */
  onlyFor?(id: string): number | undefined
  /** A button that empties every space at once. Without it a space is emptied by pressing it. */
  clears?: boolean
  /** Each tile can be used once. */
  once: boolean
  locked: boolean
  /** Once a verdict is on the page, the player says it. The last move is no longer news. */
  judged: boolean
  /** A tile in words, for a screen reader. */
  word(id: string | null): string
  /** A tile as it is drawn. */
  face(id: string): ReactNode
  act(call: ActionCall): void
}

export function useTiles({ spaces, tiles, onlyFor, clears = !onlyFor, once, locked, judged, word, face, act }: TilesInHand) {
  const n = spaces.length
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
  // Where there is only one, another tile takes the place of the one in it.
  const next = locked ? -1 : n === 1 ? 0 : chosen !== null && (onlyFor || spaces[chosen] === null) ? chosen : spaces.indexOf(null)
  /** A tile was pressed from the open words, and the next space's words take their place: the keyboard goes along. */
  const follow = useRef(false)
  useLayoutEffect(() => {
    if (!follow.current) return
    follow.current = false
    root.current?.querySelector<HTMLElement>('.sx-tiles-own[data-open] .sx-tile')?.focus({ preventScroll: true })
  }, [next])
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
      const flight = tile.animate([{ transform: `translate(${dx}px, ${dy}px)`, easing: 'cubic-bezier(.22, 1, .36, 1)' }, { transform: 'translate(0, 0)', offset: 0.7 }, { transform: 'translate(0, 3px)', offset: 0.84 }, { transform: 'translate(0, 0)' }], { duration: 270 })
      flight.onfinish = flight.oncancel = () => { el!.style.zIndex = '' }
    }
  })

  // ---- The four actions, each said aloud and each with its tile seen to travel ----------------

  const place = (id: string, at: number, from?: DOMRect) => {
    if (locked) return
    if (at < 0) return say('Every space is full. Take a tile out first.')
    const there = spaces[at] ?? null
    fly(`space:${at}`, from ?? rectOf('tray', id))
    if (there && once) fly(`tray:${there}`, rectOf(at, there))
    act({ action: 'place', tile: id, space: String(at + 1) })
    setChosen(null)
    const left = spaces.filter((s, i) => s === null && i !== at).length
    // With every space full, the next Enter is Check. On the tile it would take it back out.
    if (left && onlyFor) follow.current = !!root.current?.querySelector('.sx-tiles-tray')?.contains(document.activeElement)
    if (!left && document.activeElement instanceof HTMLElement && document.activeElement.matches('.sx-tile')) document.activeElement.blur()
    say(`${word(id)} in space ${at + 1}. ${left ? `${plural(left, 'space')} left.` : 'Every space is full.'}`)
  }
  const takeOut = (at: number, from?: DOMRect) => {
    const id = spaces[at] ?? null
    if (locked || !id) return
    if (once) fly(`tray:${id}`, from ?? rectOf(at, id))
    act({ action: 'take-out', space: String(at + 1) })
    setChosen(at)
    say(`${word(id)} taken out of space ${at + 1}.`)
  }
  const move = (from: number, to: number, fromRect?: DOMRect) => {
    const id = spaces[from] ?? null
    if (locked || !id || to < 0 || to >= n) return false
    if (from === to) {
      fly(`space:${to}`, fromRect) // Put back where it came from.
      return false
    }
    const other = spaces[to] ?? null
    fly(`space:${to}`, fromRect ?? rectOf(from, id))
    if (other) fly(`space:${from}`, rectOf(to, other))
    act({ action: 'move', from: String(from + 1), to: String(to + 1) })
    setChosen(null)
    say(other ? `${word(id)} and ${word(other)} changed places.` : `${word(id)} moved to space ${to + 1}.`)
    return true
  }
  const pressSpace = (at: number) => {
    if (locked) return
    if (onlyFor && spaces[at] && next !== at) {
      setChosen(at)
      return say(`Space ${at + 1} is open again, with ${word(spaces[at]!)} in it. Pick another word.`)
    }
    if (spaces[at]) return takeOut(at)
    const now = chosen === at ? null : at
    setChosen(now)
    say(now === null ? `Space ${at + 1} is no longer chosen.` : `Space ${at + 1} chosen. Pick a tile.`)
  }
  const clear = () => {
    if (locked || !spaces.some(Boolean)) return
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
    let boxes: (DOMRect | undefined)[] = []
    let now = new DOMRect()
    let target: number | null = null
    drag(e, {
      lift(x, y) {
        box = root.current!.getBoundingClientRect()
        home = (pressed.querySelector('.sx-tile-face[data-live]') ?? pressed).getBoundingClientRect()
        grab = { x: x - home.left, y: y - home.top }
        now = home
        boxes = spaceEls.current.map(el => el?.getBoundingClientRect())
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
        boxes.forEach((r, i) => {
          // The space it is already drawn to holds on a little longer, so it does not flicker between two.
          const reach = REACH + (i === target ? 8 : 0)
          if (!r || (onlyFor && onlyFor(id) !== i) || middle.x < r.left - reach || middle.x > r.right + reach || middle.y < r.top - reach || middle.y > r.bottom + reach) return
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
    if (to < 0 || locked || (onlyFor && onlyFor(id) !== to)) return
    e.preventDefault()
    place(id, to)
  }
  const onSpaceKey = (e: React.KeyboardEvent, at: number) => {
    if (locked || (!spaces[at] && !onlyFor)) return
    const to = e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : digitOf(e)
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      takeOut(at)
    } else if (onlyFor) {
      if (to < 0 || to >= n) return
      e.preventDefault()
      spaceEls.current[to]?.focus()
    } else if (to >= 0 && to < n && (e.key.startsWith('Arrow') || to !== at)) {
      e.preventDefault()
      if (move(at, to)) spaceEls.current[to]?.focus()
    }
  }

  /** Everything a space needs but its look: `className="sx-space"` and the room it keeps are the page's own. */
  const space = (i: number) => {
    const held = spaces[i] ?? null
    // A tile being carried has left its space for now.
    const id = carry && carry.from === i ? null : held
    return {
      live: id && face(id),
      button: {
        type: 'button' as const,
        className: 'sx-space',
        ref: (el: HTMLButtonElement | null) => { spaceEls.current[i] = el },
        'data-space': i + 1,
        'data-holds': id ? '' : undefined,
        'data-next': i === next && (!held || onlyFor) && !carry ? '' : undefined,
        'data-over': over === i ? '' : undefined,
        disabled: locked,
        'aria-label': `Space ${i + 1} of ${n}, ${held ? word(held) : 'empty'}${i !== next ? '' : onlyFor ? ', its words are open' : held ? '' : ', the next tile goes here'}`,
        onClick: () => pressSpace(i),
        onKeyDown: (e: React.KeyboardEvent) => onSpaceKey(e, i),
        onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (held) start(e, held, i) },
      },
    }
  }

  const trayTile = (id: string) => {
          const where = once ? spaces.indexOf(id) : -1
          const away = where >= 0 || (once && carry?.id === id && carry.from === 'tray')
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
              onClick={() => (where >= 0 ? takeOut(where) : place(id, next))}
              onKeyDown={e => { if (where < 0) onTileKey(e, id) }}
              onPointerDown={e => { if (where < 0) start(e, id, 'tray') }}
            >
              {face(id)}
            </button>
          )
  }
  // The words of every space lie on one another and only one lot is seen, so the tray is as tall as the tallest from the start.
  const tray = (
    <>
      <div className="sx-tiles-tray" role="group" aria-label={onlyFor && next >= 0 ? `Words for space ${next + 1}` : 'Tiles'}>
        {onlyFor ? spaces.map((_, i) => (
          <div key={i} className="sx-tiles-own" data-open={i === next ? '' : undefined} inert={i !== next}>{tiles.filter(id => onlyFor(id) === i).map(trayTile)}</div>
        )) : tiles.map(trayTile)}
      </div>

      {/* One space is emptied by pressing it. */}
      {n > 1 && clears ? <div className="sx-tiles-foot">
        <button type="button" className="sx-tiles-clear" disabled={locked} aria-disabled={!spaces.some(Boolean) || undefined} onClick={clear}>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 4.5 4 8l3.5 3.5M4.5 8h7.2a3.8 3.8 0 0 1 0 7.6H8.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Clear
        </button>
      </div> : null}

      {carry && (
        <span ref={carried} className="sx-tile sx-tile-carried" aria-hidden="true" style={{ transform: hand.current, width: carry.w, height: carry.h }}>
          {face(carry.id)}
        </span>
      )}

      {/* What just happened, said to a screen reader. A turn that repeats the same words is still said. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? ' ' : ''}`}</p>
    </>
  )

  return { root, space, tray, carrying: carry ? '' : undefined }
}
