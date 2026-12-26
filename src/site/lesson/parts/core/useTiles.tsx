// Tiles picked up and put into spaces, for every page that has them: a line of maths, a line of code, a sentence.
// The page draws its own line and decides nothing; every way of working ends in one of four actions
// (place, take-out, move, clear).
//
// Three ways in, all the same underneath:
//   pointer or finger  press a tile and it goes to the space marked as next, or, with all of them full, takes the
//                      place of the last one; press a space to
//                      choose it, or to take its tile out; or drag a tile onto a space, between
//                      spaces, or out of the line.
//   keyboard           every tile and every space is a button. Enter does what a press does. On a
//                      tile in the line the left and right arrows move it, Delete takes it out, and a
//                      digit sends a tile straight to that space. Among the tiles the arrows go from one to
//                      the next, up and down between them and the line, and Delete takes out the last one put in.
//   screen reader      each button says what it holds and where the next tile will go, and each
//                      move is said in a status line.
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ActionCall } from '@syntax-platform/course/parts/core/contract'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useDrag } from './drag'

/** Where a tile is picked up from: the tray, or a space by its index. */
type From = number | 'tray'
interface Carry { id: string; from: From; w: number; h: number }

/** How far outside a space its pull is still felt. */
const REACH = 26
/** A carried tile is held a little over a finger, so the space under it stays in sight. */
const LIFTED = 8
/** How long a pressed tile travels, and one that is let go. Slow at both ends, and it does not bounce. */
const PRESSED = 200
const LET_GO = 170
/** Whether a browser can draw one thing over all others, whatever it stands in. */
const onTop = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export interface TilesInHand {
  /** The tile in each space, by id. */
  spaces: readonly (string | null)[]
  /** Every tile there is, by id, in the order of the tray. */
  tiles: readonly string[]
  /** The one space a tile is for, where each space has tiles of its own. Only those of the open space are shown. */
  onlyFor?(id: string): number | undefined
  /** Each tile can be used once. */
  once: boolean
  locked: boolean
  /** Once a verdict is on the page, the player says it. The last move is no longer news. */
  judged: boolean
  /** A tile in words, for a screen reader. */
  word(id: string | null): string
  /** A tile as it is drawn, with its space when it is in one. */
  face(id: string, at?: number): ReactNode
  act(call: ActionCall): void
  /** A tile in a space is as wide as the space. Its words stay where they are and the rest of it grows. */
  grows?: boolean
  /** How long a tile that is let go over a space takes to lie in it. */
  lands?: number
}

export function useTiles({ spaces, tiles, onlyFor, once, locked, judged, word, face, act, grows, lands = LET_GO }: TilesInHand) {
  const n = spaces.length
  const [chosen, setChosen] = useState<number | null>(null)
  /** The space that was filled last. With every space full, a pressed tile goes there, and the one in it goes home. */
  const [last, setLast] = useState(n - 1)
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
  /** A tile let go over nothing, on its way home. The next one that is lifted ends it. */
  const homeward = useRef<Animation | null>(null)
  // Over everything, so no edge of the page cuts it off.
  useLayoutEffect(() => { if (carry && carried.current && !carried.current.matches(':popover-open')) carried.current.showPopover?.() }, [carry])
  /** Tiles that should be seen to travel after the next drawing: where to, and where from. */
  const flights = useRef<{ to: string; from: DOMRect; ms: number }[]>([])

  // The space the next pressed tile goes to: the one chosen, or the first empty one.
  // Where there is only one, another tile takes the place of the one in it.
  const next = locked ? -1 : n === 1 ? 0 : chosen !== null && (onlyFor || spaces[chosen] === null) ? chosen : spaces.indexOf(null)
  /** Whose own tiles lie in the tray. With every space full it is the last one, so its tile can still be changed for another. */
  const open = next >= 0 ? next : n - 1
  /** A tile was pressed from the open words, and the next space's words take their place: the keyboard goes along. */
  const follow = useRef(false)
  useLayoutEffect(() => {
    if (!follow.current) return
    follow.current = false
    root.current?.querySelector<HTMLElement>('.sx-tiles-own[data-open] .sx-tile')?.focus({ preventScroll: true })
  }, [next])
  const say = (text: string) => setSaid(s => ({ text, turn: s.turn + 1 }))

  const rectOf = (from: From, id: string) => (from === 'tray' ? trayEls.current.get(id) : spaceEls.current[from])?.getBoundingClientRect()
  const fly = (to: string, from: DOMRect | undefined, ms = PRESSED) => { if (from) flights.current.push({ to, from, ms }) }

  useLayoutEffect(() => {
    const list = flights.current
    flights.current = []
    if (!list.length || prefersReducedMotion()) return
    for (const { to, from, ms } of list) {
      const el = to.startsWith('space:') ? spaceEls.current[Number(to.slice(6))] : trayEls.current.get(to.slice(5))
      const tile = el?.querySelector<HTMLElement>('.sx-tile-face[data-live]')
      if (!tile || typeof tile.animate !== 'function') continue
      const now = tile.getBoundingClientRect()
      const dx = grows ? from.left - now.left : from.left + from.width / 2 - (now.left + now.width / 2)
      const dy = from.top + from.height / 2 - (now.top + now.height / 2)
      if (Math.abs(dx) + Math.abs(dy) < 2) continue
      el!.style.zIndex = '3'
      const bend = getComputedStyle(tile).borderTopLeftRadius
      const cut = (off: number) => (grows ? { clipPath: `inset(0 ${Math.max(0, off)}px 0 0 round ${bend})` } : {})
      const flight = tile.animate([{ transform: `translate(${dx}px, ${dy}px)`, ...cut(now.width - from.width) }, { transform: 'none', ...cut(0) }], { duration: ms, easing: grows ? 'cubic-bezier(.3, 0, .15, 1)' : 'cubic-bezier(.45, 0, .55, 1)' })
      flight.onfinish = flight.oncancel = () => { el!.style.zIndex = '' }
    }
  })

  // ---- The four actions, each said aloud and each with its tile seen to travel ----------------

  const place = (id: string, at: number, from?: DOMRect) => {
    if (locked) return
    if (at < 0) at = last
    setLast(at)
    const there = spaces[at] ?? null
    fly(`space:${at}`, from ?? rectOf('tray', id), from && lands)
    if (there && once) fly(`tray:${there}`, rectOf(at, there))
    act({ action: 'place', tile: id, space: String(at + 1) })
    setChosen(null)
    const left = spaces.filter((s, i) => s === null && i !== at).length
    // With every space full, the next Enter is Check. On the tile it would take it back out. The tray keeps the place for Tab.
    if (left && onlyFor) follow.current = !!root.current?.querySelector('.sx-tiles-tray')?.contains(document.activeElement)
    if (!left && document.activeElement instanceof HTMLElement && document.activeElement.matches('.sx-tile')) root.current?.querySelector<HTMLElement>('.sx-tiles-tray')?.focus({ preventScroll: true })
    say(`${word(id)} in space ${at + 1}${there ? `, in place of ${word(there)}` : ''}. ${left ? `${plural(left, 'space')} left.` : 'Every space is full.'}`)
  }
  /** One that can be used again has its like in the tray already. It is seen to go back there, and is gone. */
  const goHome = (id: string, at: number, from: DOMRect | undefined) => {
    const [box, home, tile] = [root.current, rectOf('tray', id), spaceEls.current[at]?.querySelector<HTMLElement>('.sx-tile-face[data-live]') ?? trayEls.current.get(id)?.querySelector<HTMLElement>('.sx-tile-face')]
    if (!box || !home || !tile || !from || prefersReducedMotion() || typeof tile.animate !== 'function') return
    const ghost = tile.cloneNode(true) as HTMLElement
    const at0 = box.getBoundingClientRect()
    ghost.removeAttribute('data-live')
    Object.assign(ghost.style, { position: 'absolute', left: `${from.left - at0.left}px`, top: `${from.top - at0.top}px`, width: `${from.width}px`, height: `${from.height}px`, zIndex: '4', pointerEvents: 'none' })
    ghost.setAttribute('aria-hidden', 'true')
    box.append(ghost)
    const bend = getComputedStyle(ghost).borderTopLeftRadius
    const flight = ghost.animate([
      { transform: 'none', clipPath: `inset(0 0 0 0 round ${bend})` },
      { transform: `translate(${home.left - from.left}px, ${home.top - from.top}px)`, clipPath: `inset(0 ${Math.max(0, from.width - home.width)}px 0 0 round ${bend})` },
    ], { duration: PRESSED, easing: 'cubic-bezier(.3, 0, .15, 1)' })
    flight.onfinish = flight.oncancel = () => ghost.remove()
  }
  /** `seen`: the tile in the hand is seen to go home by itself. */
  const takeOut = (at: number, from?: DOMRect, seen = false) => {
    const id = spaces[at] ?? null
    if (locked || !id) return
    if (grows && !once) goHome(id, at, from ?? rectOf(at, id))
    if (once && !seen) fly(`tray:${id}`, from ?? rectOf(at, id), from && LET_GO)
    act({ action: 'take-out', space: String(at + 1) })
    setChosen(at)
    say(`${word(id)} taken out of space ${at + 1}.`)
  }
  const move = (from: number, to: number, fromRect?: DOMRect) => {
    const id = spaces[from] ?? null
    if (locked || !id || to < 0 || to >= n) return false
    if (from === to) {
      fly(`space:${to}`, fromRect, LET_GO) // Put back where it came from.
      return false
    }
    const other = spaces[to] ?? null
    fly(`space:${to}`, fromRect ?? rectOf(from, id), fromRect && lands)
    setLast(to)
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

  // ---- Dragging ------------------------------------------------------------------------------

  const start = (e: React.PointerEvent<HTMLElement>, id: string, from: From) => {
    if (locked) return
    const pressed = e.currentTarget
    const lifted = e.pointerType === 'mouse' ? 0 : LIFTED
    let box = new DOMRect()
    let home = new DOMRect()
    let grab = { x: 0, y: 0 }
    let boxes: (DOMRect | undefined)[] = []
    let now = new DOMRect()
    let target: number | null = null
    drag(e, {
      lift(x, y) {
        homeward.current?.cancel()
        homeward.current = null
        box = onTop ? new DOMRect() : root.current!.getBoundingClientRect()
        home = (pressed.querySelector('.sx-tile-face[data-live]') ?? pressed).getBoundingClientRect()
        if (grows && from !== 'tray') home = new DOMRect(home.left, home.top, rectOf('tray', id)?.width ?? home.width, home.height)
        grab = { x: Math.min(x - home.left, home.width - 16), y: y - home.top + lifted }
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
        // Drawn over the page it stays under the finger while the page scrolls. Drawn in the page it is moved along.
        hand.current = `translate3d(${left - box.left}px, ${(onTop ? now.top : top) - box.top}px, 0)`
        if (carried.current) carried.current.style.transform = hand.current
        if (next !== target) setOver(target = next)
      },
      end(dropped) {
        setOver(null)
        const el = carried.current
        const back = dropped && from !== 'tray' ? 'tray' : from
        const to = target === null || !dropped ? rectOf(back, id) : undefined
        if (el && to && !grows && typeof el.animate === 'function' && !prefersReducedMotion()) {
          const going: Carry = { id, from: back, w: home.width, h: home.height }
          setCarry(going)
          const place = `translate3d(${to.left + (to.width - home.width) / 2 - box.left}px, ${to.top + (to.height - home.height) / 2 - box.top}px, 0)`
          const flight = homeward.current = el.animate([{ transform: hand.current }, { transform: place }], { duration: LET_GO, easing: 'cubic-bezier(.45, 0, .55, 1)', fill: 'forwards' })
          flight.onfinish = () => {
            homeward.current = null
            setCarry(now => (now === going ? null : now))
          }
          if (dropped && from !== 'tray') takeOut(from, now, true)
          return
        }
        setCarry(null)
        if (dropped && target !== null) {
          if (from === 'tray') place(id, target, now)
          else move(from, target, now)
        } else if (dropped && from !== 'tray') takeOut(from, now)
        else fly(from === 'tray' ? `tray:${id}` : `space:${from}`, now, LET_GO) // Let go over nothing: the tile goes home.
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
  /** The tiles that are seen, in their order. */
  const inTray = () => [...root.current?.querySelectorAll<HTMLElement>('.sx-tiles-tray .sx-tile:not(:disabled)') ?? []].filter(tile => !tile.closest('[inert]'))
  const onTrayKey = (e: React.KeyboardEvent) => {
    if (locked || e.defaultPrevented) return
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const at = spaces[last] ? last : spaces.map(Boolean).lastIndexOf(true)
      if (at < 0) return
      e.preventDefault()
      return takeOut(at)
    }
    if (!e.key.startsWith('Arrow')) return
    const all = inTray()
    const at = all.indexOf(document.activeElement as HTMLElement)
    const up = e.key === 'ArrowUp'
    let to: HTMLElement | null | undefined
    if (at < 0) to = up ? spaceEls.current[next < 0 ? n - 1 : next] : all[0]
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') to = all[at + (e.key === 'ArrowLeft' ? -1 : 1)]
    else {
      const from = all[at]!.getBoundingClientRect()
      const rows = all.map(tile => ({ tile, box: tile.getBoundingClientRect() })).filter(({ box }) => (up ? box.bottom <= from.top + 1 : box.top >= from.bottom - 1))
      const away = ({ box }: { box: DOMRect }) => Math.abs(box.top - from.top) * 10 + Math.abs(box.left + box.width / 2 - from.left - from.width / 2)
      to = rows.sort((a, b) => away(a) - away(b))[0]?.tile ?? (up ? spaceEls.current[next < 0 ? n - 1 : next] : null)
    }
    e.preventDefault()
    to?.focus()
  }
  const onSpaceKey = (e: React.KeyboardEvent, at: number) => {
    if (locked) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      return inTray().find(tile => !tile.hasAttribute('data-away'))?.focus()
    }
    if (!spaces[at] && !onlyFor) {
      const beside = e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : -1
      if (spaceEls.current[beside]) e.preventDefault()
      return spaceEls.current[beside]?.focus()
    }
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
    const live = id && face(id, i)
    return {
      live,
      /** What goes in the space's button: every tile that may lie in it, unseen, so that it is as wide as the widest from the start, and the one that does. */
      inside: (
        <>
          {/* First, because a tile that flies here is looked for by its face. */}
          {live}
          <span className="sx-space-room" aria-hidden="true">{tiles.filter(one => !onlyFor || onlyFor(one) === i).map(one => <Fragment key={one}>{face(one)}</Fragment>)}</span>
        </>
      ),
      /** The carried tile as it would lie here, if it is let go now. */
      shade: grows && carry && over === i ? <span className="sx-block-shade">{face(carry.id)}</span> : null,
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
              onClick={() => (where >= 0 ? takeOut(where) : place(id, onlyFor?.(id) ?? next))}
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
      <div className="sx-tiles-tray" tabIndex={-1} role="group" onKeyDown={onTrayKey} aria-label={onlyFor ? `Words for space ${open + 1}` : 'Tiles'}>
        {onlyFor ? spaces.map((_, i) => (
          <div key={i} className="sx-tiles-own" data-open={i === open ? '' : undefined} inert={i !== open}>{tiles.filter(id => onlyFor(id) === i).map(trayTile)}</div>
        )) : tiles.map(trayTile)}
      </div>

      {carry && (
        <span ref={carried} popover="manual" className="sx-tile sx-tile-carried" aria-hidden="true" style={{ transform: hand.current, width: carry.w, height: carry.h, margin: 0, padding: 0 }}>
          {face(carry.id)}
        </span>
      )}

      {/* What just happened, said to a screen reader. A turn that repeats the same words is still said. */}
      <p className="sx-sr" role="status" aria-live="polite" aria-atomic="true" data-said="">{judged ? '' : `${said.text}${said.turn % 2 ? ' ' : ''}`}</p>
    </>
  )

  return { root, space, tray, carrying: carry ? '' : undefined }
}
