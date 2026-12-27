import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useMedia } from '../useMedia'
import './panes.css'

/** Room for a list beside what is open in it. */
export const useTwoPanes = (): boolean => useMedia('(min-width: 900px)')

const depths = new Map<string, number>()

/**
 * A list, and beside it what is open in it. On a small screen they are two screens, one after the other. The arrows go
 * down the list, and with room for both what they reach opens. It fills what holds it, and each side scrolls by itself.
 */
export function Panes({ name, list, open, children }: {
  /** Which list it is, for its label and for how far down it was. */
  name: string
  list: ReactNode
  /** What is open, by its own name. On a small screen, only once it was chosen. */
  open: string | null
  children: ReactNode
}) {
  const wide = useTwoPanes()
  const pane = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (wide && pane.current) pane.current.scrollTop = depths.get(name) ?? 0
  }, [wide, name])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!by || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    const lines = [...event.currentTarget.querySelectorAll<HTMLElement>('.sx-pane-line')]
    const next = lines[lines.indexOf(document.activeElement as HTMLElement) + by]
    if (!next) return
    event.preventDefault()
    next.focus()
    if (wide) next.click()
  }

  return (
    <div className="sx-panes">
      {(wide || !open) && (
        <section ref={pane} className="sx-pane-list" aria-label={name} onKeyDown={onKeyDown} onScroll={event => depths.set(name, event.currentTarget.scrollTop)}>
          {list}
        </section>
      )}
      {(wide || open) && <div className="sx-pane-open" key={open}>{children}</div>}
    </div>
  )
}

/** One line of the list, which opens something. */
export function PaneLine({ current, onOpen, icon, title, meta, end, testId, ...rest }: {
  current: boolean
  onOpen: () => void
  icon?: ReactNode
  title: ReactNode
  meta?: ReactNode
  end?: ReactNode
  testId?: string
  'data-level'?: string
}) {
  return (
    <button type="button" className="sx-pane-line" aria-current={current || undefined} data-testid={testId} onClick={onOpen} {...rest}>
      {icon}
      <span className="sx-pane-words">
        <span className="sx-pane-title">{title}</span>
        {meta && <span className="sx-pane-meta">{meta}</span>}
      </span>
      {end && <span className="sx-pane-end">{end}</span>}
    </button>
  )
}
