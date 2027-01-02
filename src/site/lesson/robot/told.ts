// The note on a program that is open says so here, and the reply to a wrong line, and the robot reads it. Nobody has to listen.
type Hears = (say: string) => void
const hearers = new Set<Hears>()
const open = new Map<Element, string>()
/** A page is drawn ahead out of sight, with its notes, and a copy may stand in for one while it moves. */
const outOfSight = (on: Element) => on.closest('[aria-hidden="true"], [inert], [data-stand=ready]') !== null
/** Says that a note was opened, and gives what to call when it closes. */
export function tellNote(say: string, on: Element): () => void {
  open.set(on, say)
  if (!outOfSight(on)) hearers.forEach(hears => hears(say))
  return () => { open.delete(on) }
}
export const openNote = () => [...open].find(([on]) => !outOfSight(on))?.[1]
export const onNote = (hears: Hears) => { hearers.add(hears); return () => { hearers.delete(hears) } }
