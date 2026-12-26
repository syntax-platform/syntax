import { useState } from 'react'

/** How Home is, or how it was left under the page. */
export function useHomeAsLeft(home: boolean, open: boolean): 'open' | 'closed' {
  const [left, setLeft] = useState<'open' | 'closed'>(home && !open ? 'closed' : 'open')
  const now = home ? (open ? 'open' : 'closed') : left
  if (left !== now) setLeft(now)
  return now
}
