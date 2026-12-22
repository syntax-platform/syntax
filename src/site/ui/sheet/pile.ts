// What is open, in which order. Plain rules and one small store; it draws nothing (pileMotion.ts does).
import { useSyncExternalStore } from 'react'

export interface Card {
  id: string
  title: string
  /** Whether it joins the stack. One that does not stands over what is open, and closes back to it. */
  stacks: boolean
  /** A question must be answered before anything else. */
  question: boolean
  /** The window this one was opened inside of, in the code: it must stay for as long as this one does. */
  parent: string | null
  /** The button that opened it. Pressed again, it brings the window back to the front. */
  opener: Element | null
  close: () => void
}

/** Back to front. */
export type Pile = readonly Card[]

/** What does not stack stands in front of what does, whatever is opened or swapped under it. */
const settled = (pile: Pile): Pile => [...pile.filter(card => card.stacks), ...pile.filter(card => !card.stacks)]
export const stackOf = (pile: Pile): Pile => pile.filter(card => card.stacks)

export function opened(pile: Pile, card: Card): Pile {
  if (pile.some(item => item.id === card.id)) return fronted(pile, card.id)
  return settled([...pile, card])
}

export function fronted(pile: Pile, id: string): Pile {
  const card = pile.find(item => item.id === id)
  if (!card || !pile.at(-1)!.stacks || pile.at(-1) === card) return pile
  return [...pile.filter(item => item !== card), card]
}

export const closed = (pile: Pile, id: string): Pile => (pile.some(item => item.id === id) ? pile.filter(item => item.id !== id) : pile)

/** Parents outlive their place in the pile: a closed window can still hold an open one. */
const parents = new Map<string, string | null>()

/** Whether something opened inside it is still open. */
export function holds(pile: Pile, id: string): boolean {
  return pile.some(card => {
    let parent = parents.get(card.id)
    while (parent && parent !== id) parent = parents.get(parent)
    return parent === id
  })
}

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

export function openCard(card: Card): void {
  parents.set(card.id, card.parent)
  // A window opened from a menu or another small pop-up takes its place. A question stays until it is answered.
  if (card.stacks) for (const item of pile) if (!item.stacks && !item.question) item.close()
  set(opened(pile, card))
}
export const bringToFront = (id: string): void => set(fronted(pile, id))
export const closeCard = (id: string): void => set(closed(pile, id))
export function forgetCard(id: string): void {
  closeCard(id)
  parents.delete(id)
}
