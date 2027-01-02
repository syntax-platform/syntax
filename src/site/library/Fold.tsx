import { startTransition, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { useKept } from '../core/kept'
import { glide, scrollerOf } from './moves'

/** As many as can be seen as it opens. The others are made once it stands still, some at a time, so a scroll that has begun goes on. */
const AT_FIRST = 24
const MORE = 30

/** Courses under a heading that opens and shuts (moves.ts). */
export function Fold<T>({ id, title, startsOpen = false, items, children }: { id: string; title: string; startsOpen?: boolean; items: readonly T[]; children: (items: readonly T[]) => ReactNode }) {
  const [kept, keep] = useKept(`library.fold.${id}`, startsOpen)
  const [open, setOpen] = useState(kept)
  /** Shut, but still on its way back under its heading. */
  const [shuts, setShuts] = useState(false)
  const [count, setCount] = useState(kept ? Infinity : AT_FIRST)
  const [still, setStill] = useState(kept)
  const heading = useRef<HTMLButtonElement>(null)
  const from = useRef<number | undefined>(undefined)
  const turns = useRef(0)
  useEffect(() => keep(open), [open, keep])
  useEffect(() => {
    if (!still || count >= items.length) return
    const next = requestAnimationFrame(() => startTransition(() => setCount(count + MORE)))
    return () => cancelAnimationFrame(next)
  }, [still, count, items.length])

  const turn = () => {
    const button = heading.current!
    const root = button.closest<HTMLElement>('.sx-library-list')!
    const opens = !open
    const turnNow = ++turns.current
    if (opens && !shuts) from.current = scrollerOf(root).scrollTop
    void glide(root, () => flushSync(() => { setOpen(opens); setShuts(!opens); setStill(false) }), { heading: button, opens, backTo: from.current }).then(() => {
      if (turns.current !== turnNow) return
      if (opens) setStill(true)
      else {
        setShuts(false)
        setCount(AT_FIRST)
      }
    })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key === 'ArrowRight' && !open) || (event.key === 'ArrowLeft' && open)) {
      event.preventDefault()
      event.stopPropagation()
      turn()
    }
  }

  if (items.length === 0) return null
  return (
    <section className="sx-library-fold" data-open={open || undefined} data-testid={`library-group-${id}`} aria-labelledby={`library-group-${id}`}>
      <button ref={heading} type="button" id={`library-group-${id}`} data-piece="" data-stop="" aria-expanded={open} aria-controls={open ? `library-rows-${id}` : undefined} data-testid={`library-fold-${id}`} onClick={turn} onKeyDown={onKeyDown}>
        <span>{title}</span>
        <small>{items.length}</small>
        <ChevronDown className="sx-library-arrow" size={20} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {(open || shuts) && <div id={`library-rows-${id}`} className="sx-library-rows" data-shuts={shuts || undefined} inert={shuts}>{children(items.slice(0, count))}</div>}
    </section>
  )
}
