// What is open, in which order. Plain rules and one small store; it draws nothing (pileMotion.ts does).
import { useSyncExternalStore } from 'react'

export interface Card {
  id: string
  /** Two with the same key are the same window: opening the second brings the first to the front. */
  key: string
  title: string
  /** A question must be answered before anything under it can be touched. */
  question: boolean
  /** The window this one was opened inside of, in the code: it must stay for as long as this one does. */
  parent: string | null
  /** The button that opened it. Pressed again, it brings the window back to the front. */
  opener: Element | null
  /** Its own lean, in degrees, and so its own side. It never changes. */
  lean: number
  close: () => void
}

/** Back to front. */
export type Pile = readonly Card[]

const LEANS = [2.4, -2.1, 2.8, -2.6]

/** Questions stand in front of every window, whatever is opened or swapped under them. */
const settled = (pile: Pile): Pile => [...pile.filter(card => !card.question), ...pile.filter(card => card.question)]

export function opened(pile: Pile, card: Omit<Card, 'lean'>): Pile {
  const same = pile.find(item => item.key === card.key)
  if (same) return same.id === card.id ? pile : fronted(pile, same.id)
  // The lean nobody in the pile has, so two never lie on one another edge to edge.
  const lean = card.question ? 0 : LEANS.find(angle => !pile.some(item => item.lean === angle)) ?? LEANS[pile.length % LEANS.length]!
  return settled([...pile, { ...card, lean }])
}

export function fronted(pile: Pile, id: string): Pile {
  const card = pile.find(item => item.id === id)
  if (!card || pile.at(-1)?.question || pile.at(-1) === card) return pile
  return [...pile.filter(item => item !== card), card]
}

export const closed = (pile: Pile, id: string): Pile => (pile.some(item => item.id === id) ? pile.filter(item => item.id !== id) : pile)

/** How many windows lie in front of it. A question is not one of them: the pile holds still under it. */
export function depthOf(pile: Pile, id: string): number {
  const windows = pile.filter(card => !card.question)
  const at = windows.findIndex(card => card.id === id)
  return at < 0 ? 0 : windows.length - 1 - at
}

/** Whether something opened inside it is still open. */
export const holds = (pile: Pile, id: string): boolean => pile.some(card => card.parent === id || (card.parent !== null && card.parent !== id && holdsVia(pile, card.parent, id)))
function holdsVia(pile: Pile, from: string, id: string): boolean {
  const parent = parents.get(from) ?? pile.find(card => card.id === from)?.parent ?? null
  return parent === id || (parent !== null && holdsVia(pile, parent, id))
}
/** Parents outlive their place in the pile: a closed window can still hold an open one. */
const parents = new Map<string, string | null>()

let pile: Pile = []
const watchers = new Set<() => void>()
export function watchPile(watcher: () => void): () => void {
  watchers.add(watcher)
  return () => { watchers.delete(watcher) }
}
function set(next: Pile): void {
  if (next === pile) return
  pile = next
  for (const watcher of [...watchers]) watcher()
}

export const readPile = (): Pile => pile
export const usePile = (): Pile => useSyncExternalStore(watchPile, readPile, readPile)

export function openCard(card: Omit<Card, 'lean'>): void {
  parents.set(card.id, card.parent)
  set(opened(pile, card))
}
export const bringToFront = (id: string): void => set(fronted(pile, id))
export const closeCard = (id: string): void => set(closed(pile, id))
export const forgetCard = (id: string): void => { closeCard(id); parents.delete(id) }
export function updateCard(id: string, change: Pick<Card, 'title' | 'close'>): void {
  const card = pile.find(item => item.id === id)
  if (card) Object.assign(card, change)
}
