import { useLayoutEffect, useState } from 'react'
import type { PageContext } from '../../../course/pageTypes'

/** Pages read to their end since Syntax was opened. On one of them all is there at once. */
const readBefore = new Set<string>()

/** What a page tells in `total` pieces, which come one after another by the lesson's own button. Outside a lesson all of it
 *  is there at once. */
export function useComing({ key, total, onTurn, upTo = count => count, onCome }: {
  key: string
  total: number
  onTurn?: PageContext['onTurn']
  /** How many are there once this many have come, where some come together. */
  upTo?: (count: number) => number
  /** The first of those that come now. */
  onCome?: (from: number) => void
}) {
  const [first] = useState(() => (!onTurn || readBefore.has(key) ? total : upTo(1)))
  const [count, setCount] = useState(first)
  const [came, setCame] = useState<number | null>(null)
  const there = onTurn ? Math.min(count, total) : total
  const all = there === total

  useLayoutEffect(() => {
    onTurn?.({ place: null, came: [came ?? 0, there], back: null, next: all ? null : () => { onCome?.(there); setCame(there); setCount(upTo(there + 1)) } })
  // What a press does is the same for as long as the page is.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTurn, all, came, there, key])
  useLayoutEffect(() => () => onTurn?.(null), [onTurn])
  useLayoutEffect(() => { if (all && onTurn) readBefore.add(key) }, [all, key, onTurn])
  return { first, there, came }
}
