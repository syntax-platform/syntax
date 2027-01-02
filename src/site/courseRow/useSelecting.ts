import { useCallback, useEffect, useRef, useState } from 'react'
import { useEscape } from '../core/escape'

export interface Selecting {
  on: boolean
  /** What is chosen among the courses in sight, in the order they stand. One a search hides is not among them. */
  chosen: readonly string[]
  has: (id: string) => boolean
  /** Chooses a course or lets go of it, and starts selecting. `through` takes everything since the last one too. */
  toggle: (id: string, through?: boolean) => void
  toggleAll: () => void
  start: () => void
  stop: () => void
}

/** Choosing several courses of a list, to do one thing to all of them. `held` says from outside whether it goes on, such as by the address, so that Back ends it. */
export function useSelecting(ids: readonly string[], held?: Pick<Selecting, 'on' | 'start' | 'stop'>): Selecting {
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)
  const list = useRef(ids)
  list.current = ids
  const last = useRef<string | null>(null)
  const on = held ? held.on : picked !== null

  const toggle = useCallback((id: string, through = false) => {
    const from = list.current.indexOf(last.current ?? '')
    const to = list.current.indexOf(id)
    last.current = id
    setPicked(was => {
      const next = new Set(was)
      if (through && from >= 0) for (const between of list.current.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(between)
      else if (!next.delete(id)) next.add(id)
      return next
    })
  }, [])
  const toggleAll = useCallback(() => setPicked(was => new Set(list.current.every(id => was?.has(id)) ? [] : list.current)), [])
  const startOwn = useCallback(() => setPicked(was => was ?? new Set()), [])
  const letGo = useCallback(() => {
    last.current = null
    setPicked(null)
  }, [])
  const start = held?.start ?? startOwn
  const stop = held?.stop ?? letGo

  useEscape(on, stop)
  useEffect(() => { if (!on) letGo() }, [on, letGo])
  // A page that is left is not still selecting when it is come back to.
  useEffect(() => letGo, [letGo])

  return { on, chosen: picked ? ids.filter(id => picked.has(id)) : [], has: id => picked?.has(id) ?? false, toggle, toggleAll, start, stop }
}
