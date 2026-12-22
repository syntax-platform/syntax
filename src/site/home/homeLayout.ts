import { useCallback, useEffect, useRef, useState } from 'react'
import { logInfo, logWarn } from '../core/log'
import { CLOUD_SYNC_APPLIED_EVENT, markCloudSyncDirty } from '../core/sync/syncState'

/** The cards on the Board. Every one has a place, and any of them may be put away. */
export type HomeCard = 'welcome' | 'progress' | 'lead' | 'lessons'

/** The two small cards, which stand in the column. */
const SMALL: ReadonlySet<HomeCard> = new Set(['welcome', 'progress'])

export const CARD_NAMES: Record<HomeCard, string> = {
  welcome: 'Welcome',
  progress: 'Your Progress',
  lead: 'Your Next Lesson',
  lessons: 'Your Courses',
}

/**
 * Two rows. In one, the two small cards stand in a column beside a wide card; the other is a wide card across
 * the whole Board. Which is which can all change, but a wide card never stands in the column, where it would be
 * squashed, so every layout there can be looks right.
 */
export interface HomeLayout {
  /** The small card on top, the one under it, the wide card beside them, and the wide card with a row of its own. */
  order: HomeCard[]
  /** The side the column of small cards is on. */
  column: 'left' | 'right'
  /** Where the wide card's own row is. */
  row: 'top' | 'bottom'
  hidden: HomeCard[]
  /** The sizes the learner chose. A line they never moved has no size, and keeps the Board's own. */
  sizes: Partial<Record<HomeLine, number>>
}

/**
 * The lines between the cards, which can be pulled: the column's width as a share of the Board's, the wide card's
 * own row as a share of its height, and the upper small card as a share of the column beside that row.
 */
export type HomeLine = 'column' | 'row' | 'split'

/** How far each line goes. Past these a card would be too small for its words. */
export const LINE_LIMITS: Record<HomeLine, readonly [number, number]> = { column: [0.22, 0.5], row: [0.34, 0.56], split: [0.3, 0.7] }

export const clampLine = (line: HomeLine, size: number) => Math.min(LINE_LIMITS[line][1], Math.max(LINE_LIMITS[line][0], size))

export const DEFAULT_LAYOUT: HomeLayout = { order: ['welcome', 'progress', 'lead', 'lessons'], column: 'left', row: 'bottom', hidden: [], sizes: {} }

const onPhone = () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches

const isSmall = (card: HomeCard) => SMALL.has(card)

const LINES = Object.keys(LINE_LIMITS) as HomeLine[]

function readSizes(saved: unknown): HomeLayout['sizes'] {
  const sizes = (saved ?? {}) as Record<string, unknown>
  return Object.fromEntries(LINES.flatMap(line => (Number.isFinite(sizes[line]) ? [[line, clampLine(line, sizes[line] as number)]] : [])))
}

const KEY = 'syntax.home.layout.v1'
export const HOME_LAYOUT_EVENT = 'syntax:home-layout-changed'

/** Validates any raw object into a safe HomeLayout, or returns null when invalid. */
export function parseLayout(raw: unknown): HomeLayout | null {
  if (!raw || typeof raw !== 'object') return null
  const saved = raw as Partial<HomeLayout>
  const order = saved.order
  const whole = Array.isArray(order) && order.length === 4 && DEFAULT_LAYOUT.order.every(card => order.includes(card))
  if (!whole) return null
  const hidden = (Array.isArray(saved.hidden) ? saved.hidden : []).filter(card => DEFAULT_LAYOUT.order.includes(card))
  return {
    // A layout kept before small and wide cards had places of their own keeps what still holds of it.
    order: [...order.filter(isSmall), ...order.filter(card => !isSmall(card))],
    column: saved.column === 'right' ? 'right' : 'left',
    row: saved.row === 'top' ? 'top' : 'bottom',
    hidden,
    sizes: readSizes(saved.sizes),
  }
}

/** A saved layout is used only if it names every card once; anything else starts from the default. */
export function readLayout(storage: Pick<Storage, 'getItem'> = localStorage): HomeLayout {
  try {
    return parseLayout(JSON.parse(storage.getItem(KEY) ?? 'null')) ?? DEFAULT_LAYOUT
  } catch {
    return DEFAULT_LAYOUT
  }
}

/** Writes a validated Home layout onto this device (used by server sync and edit actions). */
export function writeLayout(next: HomeLayout, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(KEY, JSON.stringify(next))
    return true
  } catch {
    return false
  }
}

/** The cards as they are read, left to right and top to bottom. On a phone they stand one under another in it. */
export function sequenceOf({ order, column, row }: HomeLayout): HomeCard[] {
  const [top, under, beside, across] = order as [HomeCard, HomeCard, HomeCard, HomeCard]
  const pair = column === 'left' ? [top, under, beside] : [beside, top, under]
  return row === 'top' ? [across, ...pair] : [...pair, across]
}

const share = (size: number) => `${(size * 100).toFixed(2)}%`

/** The cards shown, by where they stand: the small ones, the wide one beside them, and the wide one across. */
function shownOf({ order, hidden }: HomeLayout) {
  const [top, under, beside, across] = order as [HomeCard, HomeCard, HomeCard, HomeCard]
  const shows = (card: HomeCard) => !hidden.includes(card)
  return {
    small: [top, under].filter(shows),
    beside: shows(beside) ? beside : null,
    across: shows(across) ? across : null,
  }
}

/**
 * The grid for a layout. A card put away leaves its room to the others, so the Board is always full: a small card
 * to the one it shared the column with, then to the wide one beside them; the wide one beside to the small cards,
 * which then run across; the wide one across to the rest, which then take the whole height.
 */
export function gridOf(layout: HomeLayout): { areas: string; columns: string; rows: string } {
  const { order, column, row, sizes } = layout
  const [top, under] = order as [HomeCard, HomeCard]
  const { small, beside, across } = shownOf(layout)
  const line = (card: HomeCard) => (!beside ? `'${card} ${card}'` : column === 'left' ? `'${card} ${beside}'` : `'${beside} ${card}'`)
  const first = small[0] ?? beside
  const pair = first ? `${line(first)} ${line(small[1] ?? first)}` : null
  // Until the learner pulls the line, Welcome is as tall as its words and Your Progress has the rest of the column.
  const pairRows = sizes.split !== undefined && small.length === 2
    ? `minmax(var(--home-${top}-least), ${(sizes.split * 100).toFixed(2)}fr) minmax(var(--home-${under}-least), ${((1 - sizes.split) * 100).toFixed(2)}fr)`
    : small[0] === 'progress' ? 'minmax(0, 1fr) auto' : 'auto minmax(0, 1fr)'
  // It gives way in a low window, where the small cards need the least they can stand in.
  const acrossRow = !pair ? 'minmax(0, 1fr)' : sizes.row === undefined ? 'var(--home-row)' : `minmax(0, ${share(sizes.row)})`
  const columnWidth = sizes.column === undefined ? 'var(--home-column)' : `max(var(--home-column-least), ${share(sizes.column)})`
  const parts = [
    ...(across ? [{ areas: `'${across} ${across}'`, rows: acrossRow }] : []),
    ...(pair ? [{ areas: pair, rows: pairRows }] : []),
  ]
  if (row === 'bottom') parts.reverse()
  return {
    areas: parts.map(part => part.areas).join(' ') || "'. .'",
    columns: column === 'left' ? `${columnWidth} minmax(0, 1fr)` : `minmax(0, 1fr) ${columnWidth}`,
    rows: parts.map(part => part.rows).join(' ') || 'minmax(0, 1fr)',
  }
}

/** Whether Welcome has more room than its words need, so it grows to fill it instead of standing in a corner. */
export function welcomeFills({ order, hidden, sizes }: HomeLayout): boolean {
  const alone = hidden.includes(order[0] === 'welcome' ? order[1]! : order[0]!)
  return !hidden.includes('welcome') && (alone || sizes.split !== undefined)
}

export interface LinePlace {
  line: HomeLine
  /** The cards it stands between, for its name. */
  between: string
  /** Where its gap is in the grid: the cell it belongs to, and the side of that cell it stands on. */
  area: string
  side: 'left' | 'right' | 'top' | 'bottom'
}

/** The lines that can be pulled in a layout, each in its gap. A line beside a card put away is not there. */
export function linesOf(layout: HomeLayout): LinePlace[] {
  const { column, row } = layout
  const { small, beside, across } = shownOf(layout)
  const name = (card: HomeCard) => CARD_NAMES[card]
  const pairStart = row === 'top' && across ? 2 : 1
  const cell = !beside ? ['1', '3'] : column === 'left' ? ['1', '2'] : ['2', '3']
  const lines: LinePlace[] = []
  if (across && (small.length > 0 || beside)) {
    lines.push({
      line: 'row',
      between: `${name(across)} and the cards ${row === 'top' ? 'under' : 'over'} it`,
      area: row === 'top' ? '1 / 1 / 2 / 3' : '3 / 1 / 4 / 3',
      side: row === 'top' ? 'bottom' : 'top',
    })
  }
  if (small.length > 0 && beside) {
    lines.push({
      line: 'column',
      between: `${small.map(name).join(', ')} and ${name(beside)}`,
      area: `${pairStart} / ${cell[0]} / ${pairStart + 2} / ${cell[1]}`,
      side: column === 'left' ? 'right' : 'left',
    })
  }
  if (small.length === 2) {
    lines.push({
      line: 'split',
      between: `${name(small[0]!)} and ${name(small[1]!)}`,
      area: `${pairStart + 1} / ${cell[0]} / ${pairStart + 2} / ${cell[1]}`,
      side: 'top',
    })
  }
  return lines
}

const swapIn = (order: HomeCard[], a: HomeCard, b: HomeCard) => order.map(card => (card === a ? b : card === b ? a : card))

/**
 * Swaps two cards. Two small cards or two wide ones trade places. A small card and a wide one cannot, so what
 * trades is what they stand in: the column and the card beside it change sides, or the two rows change over.
 */
export function swap(layout: HomeLayout, a: HomeCard, b: HomeCard): HomeLayout {
  if (a === b) return layout
  if (isSmall(a) === isSmall(b)) return { ...layout, order: swapIn(layout.order, a, b) }
  const wide = isSmall(a) ? b : a
  return wide === layout.order[2]
    ? { ...layout, column: layout.column === 'left' ? 'right' : 'left' }
    : { ...layout, row: layout.row === 'top' ? 'bottom' : 'top' }
}

/** The swap for the screen it is made on. */
export const swapHere = (layout: HomeLayout, a: HomeCard, b: HomeCard) => (onPhone() ? swapOnPhone : swap)(layout, a, b)

/** Swaps two cards on a phone, where the column is only Welcome, so any two can trade places exactly. */
export function swapOnPhone(layout: HomeLayout, a: HomeCard, b: HomeCard): HomeLayout {
  if (a === b) return layout
  const [first, second, third] = swapIn(sequenceOf(layout).filter(card => card !== 'progress'), a, b) as [HomeCard, HomeCard, HomeCard]
  const small = layout.order.slice(0, 2)
  if (first === 'welcome') return { ...layout, order: [...small, second, third], column: 'left', row: 'bottom' }
  if (second === 'welcome') return { ...layout, order: [...small, first, third], column: 'right', row: 'bottom' }
  return { ...layout, order: [...small, second, first], column: 'right', row: 'top' }
}

/** The Board's layout, kept on this device. If it cannot be kept, it still holds until the page is left. */
export function useHomeLayout() {
  const [layout, setLayout] = useState<HomeLayout>(() => readLayout())
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  // Arranged in another tab or synced from the server, it changes here as well.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY) {
        const next = readLayout()
        layoutRef.current = next
        setLayout(next)
      }
    }
    const onSync = () => {
      const next = readLayout()
      layoutRef.current = next
      setLayout(next)
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(HOME_LAYOUT_EVENT, onSync)
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, onSync)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(HOME_LAYOUT_EVENT, onSync)
      window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, onSync)
    }
  }, [])

  const apply = useCallback((update: (prev: HomeLayout) => HomeLayout, what: string) => {
    const next = update(layoutRef.current)
    layoutRef.current = next
    setLayout(next)
    logInfo('home', 'home.layout_changed', what, { ...next })
    if (!writeLayout(next)) {
      logWarn('home', 'home.layout_not_kept', 'The Home layout could not be kept on this device.')
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HOME_LAYOUT_EVENT))
    }
    markCloudSyncDirty()
  }, [])

  return {
    layout,
    arrange: (next: HomeLayout, card: HomeCard) => apply(() => next, `Moved ${CARD_NAMES[card]}.`),
    resize: (line: HomeLine, size: number | undefined) =>
      apply(prev => {
        const { [line]: _was, ...others } = prev.sizes
        return { ...prev, sizes: size === undefined ? others : { ...others, [line]: clampLine(line, size) } }
      }, `Moved the ${line} line.`),
    setHidden: (card: HomeCard, hide: boolean) =>
      apply(
        prev => ({ ...prev, hidden: hide ? [...new Set([...prev.hidden, card])] : prev.hidden.filter(other => other !== card) }),
        `${hide ? 'Put away' : 'Showed'} ${CARD_NAMES[card]}.`,
      ),
    reset: () => apply(() => DEFAULT_LAYOUT, 'Put Home back as it was.'),
  }
}
