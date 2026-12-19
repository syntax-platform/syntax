import { useCallback, useState } from 'react'
import { logInfo, logWarn } from '../core/log'

/** The cards on the Board. Every one has a place; Welcome and Your Progress may be put away. */
export type HomeCard = 'welcome' | 'progress' | 'lead' | 'lessons'

export const HIDEABLE: ReadonlySet<HomeCard> = new Set(['welcome', 'progress'])

export const CARD_NAMES: Record<HomeCard, string> = {
  welcome: 'Welcome',
  progress: 'Your Progress',
  lead: 'Your Next Lesson',
  lessons: 'Your Lessons',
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
}

export const DEFAULT_LAYOUT: HomeLayout = { order: ['welcome', 'progress', 'lead', 'lessons'], column: 'left', row: 'bottom', hidden: [] }

const onPhone = () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches

const isSmall = (card: HomeCard) => HIDEABLE.has(card)

const KEY = 'syntax.home.layout.v1'

/** A saved layout is used only if it names every card once; anything else starts from the default. */
export function readLayout(storage: Pick<Storage, 'getItem'> = localStorage): HomeLayout {
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<HomeLayout> | null
    const order = saved?.order
    const whole = Array.isArray(order) && order.length === 4 && DEFAULT_LAYOUT.order.every(card => order.includes(card))
    if (!whole) return DEFAULT_LAYOUT
    const hidden = (Array.isArray(saved?.hidden) ? saved.hidden : []).filter(card => HIDEABLE.has(card))
    return {
      // A layout kept before small and wide cards had places of their own keeps what still holds of it.
      order: [...order.filter(isSmall), ...order.filter(card => !isSmall(card))],
      column: saved?.column === 'right' ? 'right' : 'left',
      row: saved?.row === 'top' ? 'top' : 'bottom',
      hidden,
    }
  } catch {
    return DEFAULT_LAYOUT
  }
}

/** The cards as they are read, left to right and top to bottom. On a phone they stand one under another in it. */
export function sequenceOf({ order, column, row }: HomeLayout): HomeCard[] {
  const [top, under, beside, across] = order as [HomeCard, HomeCard, HomeCard, HomeCard]
  const pair = column === 'left' ? [top, under, beside] : [beside, top, under]
  return row === 'top' ? [across, ...pair] : [...pair, across]
}

/** The grid for a layout. A card put away leaves its room to the one it shared the column with, then to the wide one. */
export function gridOf({ order, column, row, hidden }: HomeLayout): { areas: string; columns: string; rows: string } {
  const [top, under, beside, across] = order as [HomeCard, HomeCard, HomeCard, HomeCard]
  const shown = [top, under].filter(card => !hidden.includes(card))
  const line = (card: HomeCard) => (column === 'left' ? `'${card} ${beside}'` : `'${beside} ${card}'`)
  const pair = `${line(shown[0] ?? beside)} ${line(shown[1] ?? shown[0] ?? beside)}`
  // Welcome is as tall as its words; Your Progress has the rest of the column.
  const pairRows = shown[0] === 'progress' ? 'minmax(0, 1fr) auto' : 'auto minmax(0, 1fr)'
  return {
    areas: row === 'top' ? `'${across} ${across}' ${pair}` : `${pair} '${across} ${across}'`,
    columns: column === 'left' ? 'var(--home-column) minmax(0, 1fr)' : 'minmax(0, 1fr) var(--home-column)',
    rows: row === 'top' ? `var(--home-row) ${pairRows}` : `${pairRows} var(--home-row)`,
  }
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

  const change = useCallback((next: HomeLayout, what: string) => {
    setLayout(next)
    logInfo('home', 'home.layout_changed', what, { ...next })
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      logWarn('home', 'home.layout_not_kept', 'The Home layout could not be kept on this device.')
    }
  }, [])

  return {
    layout,
    swapCards: (a: HomeCard, b: HomeCard) => change((onPhone() ? swapOnPhone : swap)(layout, a, b), `Swapped ${CARD_NAMES[a]} and ${CARD_NAMES[b]}.`),
    setHidden: (card: HomeCard, hide: boolean) =>
      change(
        { ...layout, hidden: hide ? [...new Set([...layout.hidden, card])] : layout.hidden.filter(other => other !== card) },
        `${hide ? 'Put away' : 'Showed'} ${CARD_NAMES[card]}.`,
      ),
    reset: () => change(DEFAULT_LAYOUT, 'Put Home back as it was.'),
  }
}
