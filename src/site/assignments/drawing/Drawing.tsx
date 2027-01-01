// A drawing on the paper: handwriting and snapping tools on the same squares. Shut, it is a picture among the working. Open,
// it is drawn on; on a phone it then has the whole paper to itself.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { onEscape } from '../../core/escape'
import { newId, type DrawingBlock } from '../model'
import type { SetTools, Tool, Tools } from '../tools'
import { DrawingTools } from './DrawingTools'
import { begin, done, framed, goOn, holdOf, type Doing } from './hand'
import { addTo, linePath, penPath, thin, WIDTH } from './ink'
import { MarksView } from './Marks'
import './sketch.css'
import { COLOURS, depthOf, far, markAt, sayAt, snap, type Colour, type Ink, type Mark, type Pt } from './shapes'

export interface DrawingProps {
  block: DrawingBlock
  open: boolean
  /** Open, it fills the paper: a phone, or a tablet held upright. `always`: it fills its place shut as well, and a touch draws at once. */
  full: boolean | 'always'
  tools: Tools
  setTools: SetTools
  /** Where its tools go while it is open. */
  dock: HTMLElement | null
  /** What scrolls the paper. */
  scroller: RefObject<HTMLElement | null>
  label: string
  onOpen: () => void
  onClose: () => void
  onChange: (change: (block: DrawingBlock) => DrawingBlock, tag?: string) => void
}

interface View { x: number; y: number; z: number }
const HOME: View = { x: 0, y: 0, z: 1 }
const MOST_ZOOM = 5
/** No square is drawn larger than this before anyone zooms in. */
const SQUARE = 34
/** A hand resting on the glass comes down about when the pen does. */
const PALM_MS = 500
const KEYS: Record<string, Tool> = { v: 'move', d: 'pen', p: 'point', l: 'line', c: 'circle', a: 'axes', t: 'label', e: 'eraser' }
const SNAPS: readonly Tool[] = ['point', 'line', 'circle']
const TOOL_WORDS: Record<Tool, string> = { move: 'Move', pen: 'Pen', point: 'Point', line: 'Line', circle: 'Circle', axes: 'Axes', label: 'Label', eraser: 'Eraser' }
const NOBODY: ReadonlySet<string> = new Set()

interface Writing { id: string | null; at: Pt; text: string }

export function Drawing({ block, open, full: mayFill, tools, setTools, dock, scroller, label, onOpen, onClose, onChange }: DrawingProps) {
  const always = mayFill === 'always', full = always || (open && mayFill)
  const { marks, wide } = block
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const live = useRef<SVGPathElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View>(HOME)
  const [doing, setDoing] = useState<Doing | null>(null)
  const [chosen, setChosen] = useState<ReadonlySet<string>>(NOBODY)
  /** Where a line or a circle was begun with a press of its own. */
  const [first, setFirst] = useState<Pt | null>(null)
  const [hover, setHover] = useState<Pt | null>(null)
  /** The keyboard's place on the paper. */
  const [spot, setSpot] = useState<Pt | null>(null)
  const [writing, setWriting] = useState<Writing | null>(null)
  /** What is still to be put down. A field that closes loses the keyboard too, and that must not put it down again. */
  const unwritten = useRef(writing)
  unwritten.current = writing
  const [said, setSaid] = useState('')

  useLayoutEffect(() => {
    const el = svg.current
    if (!el) return
    const measure = () => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight }) }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [full])

  // ---- What part of the paper is seen ----
  const base = size.w ? (always ? size.w / wide : full ? Math.min(size.w / wide, SQUARE * 1.3) : Math.min(size.w / wide, size.h / block.high)) : 1
  const scale = base * view.z
  const seen: Pt = size.w ? [size.w / scale, size.h / scale] : [wide, block.high]
  // Open on a phone the paper goes on under what is drawn, so there is always room for more.
  const high = full ? Math.max(block.high + 6, size.h / base) : block.high
  const hold = (v: View): View => {
    const [w, h] = [size.w / (base * v.z), size.h / (base * v.z)]
    const within = (at: number, room: number, all: number) => (room >= all ? (all - room) / 2 : Math.min(all - room, Math.max(0, at)))
    return { z: v.z, x: within(v.x, w, wide), y: h >= high ? 0 : within(v.y, h, high) }
  }
  const at = hold(view)
  const now = useRef({ at, scale, base, size, marks, tools, chosen, first, hold, full })
  now.current = { at, scale, base, size, marks, tools, chosen, first, hold, full }

  const zoomAt = (z: number, x: number, y: number) => {
    const { at, scale, base, hold } = now.current
    const to = Math.min(MOST_ZOOM, Math.max(1, z))
    // What is under the fingers stays under them.
    setView(hold({ z: to, x: at.x + x / scale - x / (base * to), y: at.y + y / scale - y / (base * to) }))
  }
  /** Moves the paper under the hand, and the page round it by what is left over. */
  const pan = (dx: number, dy: number) => {
    const { at, scale, hold, full } = now.current
    const to = hold({ ...at, x: at.x - dx / scale, y: at.y - dy / scale })
    const left = dy - (at.y - to.y) * scale
    now.current.at = to
    setView(to)
    if (!full && scroller.current && Math.abs(left) > 0.5) scroller.current.scrollTop -= left
    return to.x !== at.x || to.y !== at.y
  }
  const panNow = useRef(pan), zoomNow = useRef(zoomAt)
  panNow.current = pan
  zoomNow.current = zoomAt
  useEffect(() => {
    const el = svg.current
    if (!el || !(open || always)) return
    const onWheel = (event: WheelEvent) => {
      const { at, full } = now.current
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        const r = el.getBoundingClientRect()
        zoomNow.current(at.z * Math.exp(-event.deltaY * 0.01), event.clientX - r.left, event.clientY - r.top)
      } else if (at.z > 1 || full) {
        event.preventDefault()
        panNow.current(-event.deltaX, -event.deltaY)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [open, always])

  // ---- Changing the drawing ----
  const put = (next: Mark[], tag?: string) => {
    if (next.length === marks.length && next.every((mark, i) => mark === marks[i])) return
    const depth = depthOf(next)
    onChange(was => ({ ...was, marks: next, high: depth > was.high ? depth + 2 : was.high }), tag)
  }
  const stop = () => {
    ink.current = null
    if (live.current) live.current.setAttribute('d', '')
    setDoing(null)
  }
  const close = () => {
    stop()
    setFirst(null)
    setChosen(NOBODY)
    setHover(null)
    setSpot(null)
    onClose()
  }
  const leave = useRef(() => {})
  // One press of Escape is one step: what was begun, what is chosen, then the drawing itself.
  leave.current = () => {
    if (writing) dropWriting()
    else if (doing || first) { stop(); setFirst(null) }
    else if (chosen.size) setChosen(NOBODY)
    else close()
  }
  useEffect(() => (open ? onEscape(() => leave.current()) : undefined), [open])
  useEffect(() => {
    if (!always) setView(HOME)
    if (!open) {
      setChosen(NOBODY)
      setFirst(null)
      setHover(null)
      setSpot(null)
      setWriting(null)
    }
  }, [open, always])
  useEffect(() => { setFirst(null); setHover(null) }, [tools.tool])

  // ---- Handwriting goes straight onto the page: nothing else is drawn again while the hand moves ----
  const ink = useRef<{ pts: number[]; pressed: boolean } | null>(null)
  const showInk = () => {
    if (!ink.current || !live.current) return
    const { pts, pressed } = ink.current
    live.current.setAttribute('d', pressed ? penPath(pts, WIDTH[tools.wide ? 'wide' : 'fine']) : linePath(pts))
  }
  const startInk = (p: Pt, pressure: number, pressed: boolean) => {
    ink.current = { pts: [p[0], p[1], pressure], pressed }
    live.current?.setAttribute('class', pressed ? 'is-filled' : '')
    showInk()
  }
  const endInk = () => {
    const was = ink.current
    ink.current = null
    if (!was) return
    const mark: Ink = { id: newId(), t: 'ink', colour: tools.colour, wide: tools.wide, pressed: was.pressed, pts: thin(was.pts) }
    put([...marks, mark])
  }
  // The line being written goes once the same line is there as a mark.
  useLayoutEffect(() => { if (!ink.current) live.current?.setAttribute('d', '') }, [marks])

  // ---- A hand on the paper ----
  const from = useRef<DOMRect | null>(null)
  const placeOf = (event: { clientX: number; clientY: number }): Pt => {
    const r = from.current!
    return [now.current.at.x + (event.clientX - r.left) / now.current.scale, now.current.at.y + (event.clientY - r.top) / now.current.scale]
  }
  const reachOf = (touch: boolean, free = false) => ({ near: Math.min(1.4, (touch ? 20 : 11) / scale), free })
  const start = (p: Pt, touch: boolean, free: boolean) => {
    if (tools.tool === 'label') return
    const next = begin(tools, marks, chosen, first, p, reachOf(touch, free))
    setDoing(next.doing)
    setChosen(next.chosen)
  }
  const finish = (doing: Doing, touch: boolean, p: Pt) => {
    setDoing(null)
    if ((doing.k === 'line' || doing.k === 'circle') && far(doing.a, doing.b) === 0) {
      // Pressed and let go in one place: the other end is the next press.
      setFirst(doing.second ? null : doing.a)
      return
    }
    setFirst(null)
    if (doing.k === 'frame') {
      const all = framed(doing, marks)
      setChosen(all)
      if (all.size) setSaid(`${all.size} chosen`)
      return
    }
    if (doing.k === 'point') {
      const there = marks.find(mark => mark.t === 'point' && far(mark.at, doing.at) < 1e-6)
      if (there?.t === 'point') return write(there)
    }
    if (doing.k === 'corner' || doing.k === 'carry') {
      const still = doing.k === 'corner' ? far(doing.from, doing.to) === 0 : far(doing.by, [0, 0]) === 0
      const on = still && markAt(marks, p, reachOf(touch).near)
      // A second press on what is chosen already goes into its words.
      if (on && twice.current === on.id && (on.t === 'label' || on.t === 'point')) return write(on)
      twice.current = still && on ? on.id : null
    }
    put(done(doing, marks, tools))
    const where = holdOf(doing)
    if (where) setSaid(`${TOOL_WORDS[tools.tool]} ${sayAt(marks, where) || `${where[0]} across, ${where[1]} down`}`)
  }
  const twice = useRef<string | null>(null)

  // ---- Words on the drawing ----
  const write = (mark: Mark) => {
    if (mark.t === 'label') setWriting({ id: mark.id, at: mark.at, text: mark.text })
    if (mark.t === 'point') setWriting({ id: mark.id, at: mark.at, text: mark.name })
  }
  const label_ = (p: Pt, touch: boolean) => {
    const on = markAt(marks.filter(mark => mark.t === 'label' || mark.t === 'point'), p, reachOf(touch).near)
    if (on) write(on)
    else setWriting({ id: null, at: [Math.round(p[0] * 4) / 4, Math.round(p[1] * 4) / 4], text: '' })
  }
  const dropWriting = () => {
    unwritten.current = null
    setWriting(null)
  }
  const written = () => {
    if (!unwritten.current) return
    const { id, at, text } = unwritten.current
    const words = text.trim()
    dropWriting()
    if (id === null) {
      if (words) put([...marks, { id: newId(), t: 'label', colour: tools.colour, at, text: words }])
    } else put(marks.flatMap((mark): Mark[] => (mark.id !== id ? [mark] : mark.t === 'label' ? (words ? [mark.text === words ? mark : { ...mark, text: words }] : []) : mark.t === 'point' ? [mark.name === words ? mark : { ...mark, name: words }] : [mark])))
    svg.current?.focus({ preventScroll: true })
  }

  const fingers = useRef(new Map<number, Pt>())
  const lead = useRef<{ id: number; touch: boolean; pen: boolean } | null>(null)
  const pinch = useRef<{ far: number; mid: Pt } | null>(null)
  const panning = useRef<{ id: number; at: Pt } | null>(null)
  const penAt = useRef(0)
  // Opening moves what is round it a little, and a line may be under way already.
  useLayoutEffect(() => { if (lead.current && svg.current) from.current = svg.current.getBoundingClientRect() }, [open])
  // Safari would otherwise answer a held or a double press with its magnifier.
  useEffect(() => {
    const el = svg.current
    if (!el || !(open || always)) return
    const onTouch = (event: TouchEvent) => event.preventDefault()
    el.addEventListener('touchstart', onTouch, { passive: false })
    return () => el.removeEventListener('touchstart', onTouch)
  }, [open, always])
  const still = useRef<Doing | null>(null)
  still.current = doing

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const { pointerType: type, pointerId: id } = event
    if (!open) {
      // A finger may only be scrolling past: its tap opens the drawing (onClick).
      if ((type === 'touch' && !always) || event.button) return
      onOpen()
      // It is about to fill the paper, so what is under the hand now will not be.
      if (mayFill && !always) return
    }
    if (writing) written()
    const spot: Pt = [event.clientX, event.clientY]
    from.current = event.currentTarget.getBoundingClientRect()
    setSpot(null)
    if (type === 'pen') {
      penAt.current = event.timeStamp
      if (!tools.penSeen) setTools({ penSeen: true, fingerDraws: false })
      // The hand that holds the pen came down first.
      if (lead.current?.touch) stop()
      fingers.current.clear()
      pinch.current = panning.current = null
    } else if (type === 'touch') {
      if (lead.current?.pen || event.timeStamp - penAt.current < PALM_MS) return
      fingers.current.set(id, spot)
      if (fingers.current.size === 2) {
        const [a, b] = [...fingers.current.values()] as [Pt, Pt]
        stop()
        lead.current = panning.current = null
        pinch.current = { far: far(a, b), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
      }
      if (fingers.current.size > 1 || pinch.current) return
    } else if (event.button > 1) return
    event.currentTarget.setPointerCapture?.(id)
    event.currentTarget.focus({ preventScroll: true })
    if (event.button === 1 || (type === 'touch' && tools.penSeen && !tools.fingerDraws)) {
      event.preventDefault()
      panning.current = { id, at: spot }
      return
    }
    lead.current = { id, touch: type === 'touch', pen: type === 'pen' }
    const p = placeOf(event)
    setHover(null)
    if (tools.tool === 'pen') startInk(p, event.pressure || 0.5, type === 'pen')
    else start(p, type === 'touch', event.altKey)
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const spot: Pt = [event.clientX, event.clientY]
    if (event.pointerType === 'touch' && fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, spot)
    if (pinch.current) {
      if (fingers.current.size < 2) return
      const [a, b] = [...fingers.current.values()] as [Pt, Pt]
      const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], wide = far(a, b)
      const r = from.current!
      const { at, base, hold } = now.current
      const to = Math.min(MOST_ZOOM, Math.max(1, at.z * (wide / (pinch.current.far || 1))))
      // Both at once: larger round the fingers, and along with them.
      const [x, y] = [mid[0] - r.left, mid[1] - r.top]
      const under: Pt = [at.x + (pinch.current.mid[0] - r.left) / (base * at.z), at.y + (pinch.current.mid[1] - r.top) / (base * at.z)]
      const next = hold({ z: to, x: under[0] - x / (base * to), y: under[1] - y / (base * to) })
      if (to === 1 && !now.current.full && scroller.current) {
        scroller.current.scrollTop -= mid[1] - pinch.current.mid[1]
        from.current = event.currentTarget.getBoundingClientRect()
      }
      now.current.at = next
      setView(next)
      pinch.current = { far: wide, mid }
      return
    }
    if (panning.current?.id === event.pointerId) {
      pan(spot[0] - panning.current.at[0], spot[1] - panning.current.at[1])
      panning.current.at = spot
      return
    }
    if (event.pointerType === 'pen') penAt.current = event.timeStamp
    if (lead.current?.id !== event.pointerId) {
      // The place a press would snap to is ringed under a mouse and a hovering pen.
      if (!open || event.pointerType === 'touch' || !SNAPS.includes(tools.tool)) return
      from.current = event.currentTarget.getBoundingClientRect()
      const next = snap(placeOf(event), marks, reachOf(false).near)
      setHover(was => (was && was[0] === next[0] && was[1] === next[1] ? was : next))
      return
    }
    if (ink.current) {
      const all = event.nativeEvent.getCoalescedEvents?.() ?? []
      const steady = lead.current.pen ? 0.8 : 0.6
      for (const one of all.length ? all : [event.nativeEvent]) {
        const [x, y] = placeOf(one)
        addTo(ink.current.pts, x, y, one.pressure || 0.5, 0.9 / scale, steady)
      }
      showInk()
      return
    }
    if (doing) setDoing(goOn(doing, marks, placeOf(event), reachOf(lead.current.touch, event.altKey)))
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    fingers.current.delete(event.pointerId)
    if (!fingers.current.size) pinch.current = null
    if (panning.current?.id === event.pointerId) panning.current = null
    if (event.pointerType === 'pen') penAt.current = event.timeStamp
    if (lead.current?.id !== event.pointerId) return
    const { touch } = lead.current
    lead.current = null
    const p = placeOf(event)
    if (ink.current) {
      // Steadying leaves the line a little behind the hand; its end is where the hand was lifted.
      const { pts } = ink.current
      if (pts.length > 3) pts.push(p[0], p[1], pts.at(-1)! * 0.7)
      showInk()
      endInk()
    } else if (tools.tool === 'label') label_(p, touch)
    else if (still.current) finish(goOn(still.current, marks, p, reachOf(touch, event.altKey)), touch, p)
  }
  const onPointerCancel = (event: PointerEvent<SVGSVGElement>) => {
    fingers.current.delete(event.pointerId)
    if (!fingers.current.size) pinch.current = null
    if (panning.current?.id === event.pointerId) panning.current = null
    if (lead.current?.id !== event.pointerId) return
    lead.current = null
    stop()
  }

  // ---- The keyboard: arrows move a place on the paper, Enter comes down and lifts ----
  const remove = () => {
    if (!chosen.size) return
    put(marks.filter(mark => !chosen.has(mark.id)))
    setChosen(NOBODY)
  }
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const { key } = event
    if (!open) {
      if (key !== 'Enter' && key !== ' ') return
      event.preventDefault()
      onOpen()
      return
    }
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[key]
    const reach = { near: 0.3 }
    if (way) {
      event.preventDefault()
      const by = event.shiftKey ? 0.5 : 1
      const old = spot ?? [Math.floor(wide / 2), Math.floor(block.high / 2)]
      const next: Pt = spot ? [Math.min(wide, Math.max(0, old[0]! + way[0] * by)), Math.min(high, Math.max(0, old[1]! + way[1] * by))] : [old[0]!, old[1]!]
      setSpot(next)
      setSaid(sayAt(marks, next) || `${next[0]} across, ${next[1]} down`)
      if (doing) setDoing(goOn(doing, marks, next, reach))
      // On a paper larger than its window, the place stays in sight.
      const { at } = now.current
      const see = (p: number, from: number, room: number) => (p < from + 1 ? p - 1 : p > from + room - 1 ? p - room + 1 : from)
      setView({ z: at.z, x: see(next[0], at.x, seen[0]), y: see(next[1], at.y, seen[1]) })
      return
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (event.repeat) return
      if (!spot) return setSpot([Math.floor(wide / 2), Math.floor(block.high / 2)])
      if (tools.tool === 'pen') return setSaid('The pen needs a hand. The other tools work with the keyboard: press L for a line.')
      if (tools.tool === 'label') return label_(spot, false)
      if (doing) return finish(goOn(doing, marks, spot, reach), false, spot)
      const next = begin(tools, marks, chosen, first, spot, reach)
      setChosen(next.chosen)
      if (!next.doing) return
      // Only what is carried from one place to another waits for a second press.
      if (['line', 'circle', 'corner', 'carry', 'frame'].includes(next.doing.k) && first === null) setDoing(next.doing)
      else finish(next.doing, false, spot)
      return
    }
    if (key === 'Delete' || key === 'Backspace') {
      event.preventDefault()
      if (chosen.size) return remove()
      const on = spot && markAt(marks, spot, 0.3)
      if (on) put(marks.filter(mark => mark !== on))
      return
    }
    if (key === '+' || key === '=') return zoomAt(view.z * 1.3, size.w / 2, size.h / 2)
    if (key === '-') return zoomAt(view.z / 1.3, size.w / 2, size.h / 2)
    if (key === '0') return setView(HOME)
    const tool = KEYS[key.toLowerCase()]
    if (tool) {
      event.preventDefault()
      setTools({ tool })
      setSaid(TOOL_WORDS[tool])
    }
  }

  // ---- What the tools say about what is chosen ----
  const picked = useMemo(() => marks.filter(mark => chosen.has(mark.id)), [marks, chosen])
  const change = (next: (mark: Mark) => Mark) => put(marks.map(mark => (chosen.has(mark.id) ? next(mark) : mark)))
  const setColour = (colour: Colour) => {
    setTools({ colour })
    if (picked.length) change(mark => (mark.colour === colour || mark.t === 'axes' ? mark : { ...mark, colour }))
  }

  const shown = doing ? done(doing, marks, tools) : marks
  // Small squares, or long numbers, leave room for every other number only.
  const every = scale < 20 || (marks.find(mark => mark.t === 'axes')?.step ?? 1) >= 10 ? 2 : 1
  const ring = holdOf(doing) ?? hover ?? (doing ? null : first)
  const lines = useMemo(() => {
    // Shut, it may stand in a place of another shape, which its squares then fill.
    const out = full ? 0 : Math.max(0, Math.ceil((seen[0] - wide) / 2)), [w, h] = [wide + out, Math.ceil(full ? high : Math.max(high, seen[1] - 0.1))]
    const across = Array.from({ length: h + 1 }, (_, i) => `M${-out} ${i}H${w}`), down = Array.from({ length: w + out + 1 }, (_, i) => `M${i - out} 0V${h}`)
    return block.ground === 'plain' ? '' : block.ground === 'lines' ? across.filter((_, i) => i % 2 === 0).join('') : [...across, ...down].join('')
  }, [wide, high, block.ground, full, seen[0], seen[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  const screen = (p: Pt) => ({ left: (p[0] - at.x) * scale, top: (p[1] - at.y) * scale })

  const surface = (
    <div ref={box} className="sx-sketch" data-open={open || undefined} data-full={full || undefined} data-ground={block.ground}
      style={full ? undefined : { aspectRatio: `${wide} / ${block.high}`, maxWidth: wide * SQUARE }}>
      <svg
        ref={svg}
        className="sx-sketch-paper"
        data-testid="drawing"
        data-tool={open ? tools.tool : undefined}
        role={open ? 'application' : 'button'}
        aria-label={open ? `${label}. ${TOOL_WORDS[tools.tool]}. The arrow keys move over the squares, and Enter draws.` : `${label}, ${marks.length ? `${marks.length} ${marks.length === 1 ? 'thing' : 'things'} on it` : 'empty'}. Open to draw.`}
        tabIndex={0}
        viewBox={size.w ? `${at.x} ${at.y} ${seen[0]} ${seen[1]}` : `0 0 ${wide} ${block.high}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={() => setHover(null)}
        onClick={() => { if (!open) onOpen() }}
        onKeyDown={onKeyDown}
        onContextMenu={event => { if (open) event.preventDefault() }}
      >
        <path className="sx-sketch-ground" d={lines} />
        {full && <path className="sx-sketch-edge" d={`M0 0V${high}M${wide} 0V${high}`} />}
        <MarksView marks={shown} wide={wide} high={high} every={every} chosen={chosen} going={doing?.k === 'erase' ? doing.ids : undefined} />
        <g className="sx-sketch-mark" data-colour={tools.colour}><path ref={live} strokeWidth={WIDTH[tools.wide ? 'wide' : 'fine']} /></g>
        {doing?.k === 'frame' && <rect className="sx-sketch-frame" x={Math.min(doing.a[0], doing.b[0])} y={Math.min(doing.a[1], doing.b[1])} width={Math.abs(doing.a[0] - doing.b[0])} height={Math.abs(doing.a[1] - doing.b[1])} />}
        {ring && <circle className="sx-sketch-ring" cx={ring[0]} cy={ring[1]} r={(lead.current?.touch ? 26 : 9) / scale} />}
        {spot && <path className="sx-sketch-spot" d={`M${spot[0] - 0.6} ${spot[1]}h1.2M${spot[0]} ${spot[1] - 0.6}v1.2`} />}
      </svg>
      {ring && sayAt(marks, ring) && !writing && (
        <span className="sx-sketch-read" aria-hidden="true" data-touch={lead.current?.touch || undefined} style={{ transform: `translate(${screen(ring).left}px, ${screen(ring).top}px)` }}><span>{sayAt(marks, ring)}</span></span>
      )}
      {writing && (
        <input
          className="sx-sketch-write"
          style={{ left: Math.min(size.w - 70, Math.max(70, screen(writing.at).left)), top: Math.max(24, screen(writing.at).top) }}
          ref={field}
          value={writing.text}
          maxLength={40}
          aria-label={marks.find(mark => mark.id === writing.id)?.t === 'point' ? 'Name of the point' : 'Label'}
          data-testid="drawing-label"
          autoComplete="off"
          onChange={event => setWriting({ ...writing, text: event.target.value })}
          onBlur={written}
          onKeyDown={event => {
            event.stopPropagation()
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) written()
            // Its own words go first; the drawing stays as it is.
            if (event.key === 'Escape') {
              dropWriting()
              svg.current?.focus({ preventScroll: true })
            }
          }}
        />
      )}
      <span className="sx-sr-only" role="status">{said}</span>
    </div>
  )

  return (
    <>
      {surface}
      {!full && <Foot shown={open} high={block.high} least={Math.max(4, depthOf(marks))} square={scale} onHigh={high => onChange(was => ({ ...was, high }), `high-${block.id}`)} />}
      {open && dock && createPortal(
        <DrawingTools
          tools={tools}
          setTools={setTools}
          colours={COLOURS}
          onColour={setColour}
          picked={picked}
          zoomed={view.z > 1.01}
          onWhole={() => setView(HOME)}
          onChangePicked={change}
          onRename={mark => write(mark)}
          onRemove={remove}
          onDone={close}
        />, dock)}
    </>
  )
}

/** Written into at once. */
const field = (el: HTMLInputElement | null) => {
  if (!el || el.dataset.met) return
  el.dataset.met = '1'
  el.focus({ preventScroll: true })
  el.select()
}

/** The lower edge of an open drawing, which makes it longer or shorter. */
function Foot({ shown, high, least, square, onHigh }: { shown: boolean; high: number; least: number; square: number; onHigh: (high: number) => void }) {
  const held = useRef<{ from: number; high: number } | null>(null)
  const most = 60
  const to = useCallback((next: number) => onHigh(Math.min(most, Math.max(least, Math.round(next)))), [least, onHigh])
  const drop = () => { held.current = null }
  // Its room is there while it is shut, so opening a drawing moves nothing.
  if (!shown) return <div className="sx-sketch-foot" aria-hidden="true" />
  return (
    <div role="separator" className="sx-sketch-foot" data-shown="" aria-orientation="horizontal" aria-label="How long the drawing is" aria-valuenow={high} aria-valuemin={least} aria-valuemax={most} tabIndex={0}
      onKeyDown={event => {
        const by = ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[event.key]
        if (!by) return
        event.preventDefault()
        to(high + by)
      }}
      onPointerDown={event => {
        event.preventDefault()
        held.current = { from: event.clientY, high }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => { if (held.current) to(held.current.high + (event.clientY - held.current.from) / square) }}
      onPointerUp={drop} onPointerCancel={drop} />
  )
}
