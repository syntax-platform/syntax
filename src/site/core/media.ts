interface Known {
  matches: boolean
  watchers: Set<() => void>
}

const known = new Map<string, Known>()
let asks: typeof window.matchMedia | null = null

function look(query: string): Known | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  if (asks !== window.matchMedia) {
    known.clear()
    asks = window.matchMedia
  }
  const before = known.get(query)
  if (before) return before
  const list = window.matchMedia(query)
  const now: Known = { matches: list.matches, watchers: new Set() }
  if (typeof list.addEventListener !== 'function') return now
  list.addEventListener('change', () => {
    now.matches = list.matches
    for (const tell of now.watchers) tell()
  })
  known.set(query, now)
  return now
}

/** Whether the window is like this. A browser asked for it works out every style on the page first, so it is asked once and then says when it changes. */
export const mediaIs = (query: string): boolean => look(query)?.matches ?? false

export function watchMedia(query: string, tell: () => void): () => void {
  const watchers = look(query)?.watchers
  watchers?.add(tell)
  return () => void watchers?.delete(tell)
}
