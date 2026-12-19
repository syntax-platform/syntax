import { useCallback, useState } from 'react'
import { logInfo, logWarn } from '../core/log'

/** The cards on the Board. Every one has a place; Welcome and Your Progress may be put away. */
export type HomeCard = 'welcome' | 'progress' | 'lead' | 'lessons'

/** The Board's four places, in the order a layout fills them: top left, under it, the big one, across the bottom. */
export const PLACES = ['w', 'p', 'l', 'n'] as const

export const HIDEABLE: ReadonlySet<HomeCard> = new Set(['welcome', 'progress'])

export const CARD_NAMES: Record<HomeCard, string> = {
  welcome: 'Welcome',
  progress: 'Your Progress',
  lead: 'Your Next Lesson',
  lessons: 'Your Lessons',
}

export interface HomeLayout {
  /** Which card stands in each place, in the order of PLACES. */
  order: HomeCard[]
  hidden: HomeCard[]
}

export const DEFAULT_LAYOUT: HomeLayout = { order: ['welcome', 'progress', 'lead', 'lessons'], hidden: [] }

const KEY = 'syntax.home.layout.v1'

/** A saved layout is used only if it names every card once; anything else starts from the default. */
export function readLayout(storage: Pick<Storage, 'getItem'> = localStorage): HomeLayout {
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<HomeLayout> | null
    const order = saved?.order
    const whole = Array.isArray(order) && order.length === 4 && DEFAULT_LAYOUT.order.every(card => order.includes(card))
    if (!whole) return DEFAULT_LAYOUT
    const hidden = (Array.isArray(saved?.hidden) ? saved.hidden : []).filter(card => HIDEABLE.has(card))
    return { order: [...order], hidden }
  } catch {
    return DEFAULT_LAYOUT
  }
}

/** The grid's areas once some places are empty: a hidden card's neighbour in its column takes its room. */
export function areasOf(layout: HomeLayout): string {
  const shown = (place: number) => !layout.hidden.includes(layout.order[place]!)
  const top = shown(0) ? 'w' : shown(1) ? 'p' : 'l'
  const under = shown(1) ? 'p' : shown(0) ? 'w' : 'l'
  return `'${top} l' '${under} l' 'n n'`
}

/** Swaps the cards in two places. */
export function swap(layout: HomeLayout, a: HomeCard, b: HomeCard): HomeLayout {
  const order = [...layout.order]
  const i = order.indexOf(a)
  const j = order.indexOf(b)
  if (i < 0 || j < 0 || i === j) return layout
  ;[order[i], order[j]] = [order[j]!, order[i]!]
  return { ...layout, order }
}

/** The Board's layout, kept on this device. If it cannot be kept, it still holds until the page is left. */
export function useHomeLayout() {
  const [layout, setLayout] = useState<HomeLayout>(() => readLayout())

  const change = useCallback((next: HomeLayout, what: string) => {
    setLayout(next)
    logInfo('home', 'home.layout_changed', what, { order: next.order, hidden: next.hidden })
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      logWarn('home', 'home.layout_not_kept', 'The Home layout could not be kept on this device.')
    }
  }, [])

  return {
    layout,
    swapCards: (a: HomeCard, b: HomeCard) => change(swap(layout, a, b), `Swapped ${CARD_NAMES[a]} and ${CARD_NAMES[b]}.`),
    setHidden: (card: HomeCard, hide: boolean) =>
      change(
        { ...layout, hidden: hide ? [...new Set([...layout.hidden, card])] : layout.hidden.filter(other => other !== card) },
        `${hide ? 'Put away' : 'Showed'} ${CARD_NAMES[card]}.`,
      ),
    reset: () => change(DEFAULT_LAYOUT, 'Put Home back as it was.'),
  }
}
