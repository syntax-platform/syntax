// The note on a program that is open says so here, and the robot reads it. Nobody has to listen.
type Hears = (say: string) => void
const hearers = new Set<Hears>()
let open: string | null = null
/** Says that a note was opened, and gives what to call when it closes. */
export function tellNote(say: string): () => void {
  open = say
  hearers.forEach(hears => hears(say))
  return () => { if (open === say) open = null }
}
export const openNote = () => open
export const onNote = (hears: Hears) => { hearers.add(hears); return () => { hearers.delete(hears) } }
