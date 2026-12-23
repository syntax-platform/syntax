// A list, and beside it what is open in it. On a small screen they are two screens, one after the other.
import { createContext, useContext, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { pressLink } from '../ui/page'
import { useAdmin } from './AdminHost'

/** In a list: the address of what stands open beside it. */
const Beside = createContext<string | null>(null)
const depths = new Map<string, number>()

export function Panes({ name, look, list, open, children }: {
  /** Which list it is, for keeping how far down it was. */
  name: string
  /** Search and filters, which stay above the list. */
  look?: ReactNode
  list: ReactNode
  /** The address of what is open. On a small screen, only once it was chosen. */
  open: string | null
  children: ReactNode
}) {
  const { wide } = useAdmin()
  const pane = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (wide && pane.current) pane.current.scrollTop = depths.get(name) ?? 0
  }, [wide, name])

  // The arrows go down the list, and what they reach opens beside it.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!by || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    const lines = [...event.currentTarget.querySelectorAll<HTMLElement>('.adm-line')]
    const here = lines.findIndex(line => line === document.activeElement)
    const next = here < 0 ? (by > 0 ? lines[0] : undefined) : lines[here + by]
    if (!next) return
    event.preventDefault()
    next.focus()
    if (wide) next.click()
  }

  return (
    <div className="adm-panes">
      {(wide || !open) && (
        <section className="adm-list" aria-label={name} onKeyDown={onKeyDown}>
          {look && <div className="adm-look">{look}</div>}
          <div ref={pane} className="adm-list-pane" onScroll={event => depths.set(name, event.currentTarget.scrollTop)}>
            <Beside.Provider value={wide ? open : null}>{list}</Beside.Provider>
          </div>
        </section>
      )}
      {(wide || open) && <div className="adm-open" key={open} data-testid="admin-open">{children}</div>}
    </div>
  )
}

/** One line that opens something. */
export function Line({ to, icon, title, meta, end, testId }: { to: string; icon?: ReactNode; title: ReactNode; meta: ReactNode; end?: ReactNode; testId?: string }) {
  const { path, go } = useAdmin()
  const beside = useContext(Beside)
  // Going down a list is one stay in it, so Back leads out of the list and not back up it.
  const replace = beside !== null && path === beside
  return (
    <a className="adm-line" href={to} aria-current={beside === to || undefined} data-testid={testId} onClick={event => pressLink(event, () => { if (path !== to) go(to, { replace }) })}>
      {icon}
      <span className="adm-line-words">
        <span className="adm-line-title">{title}</span>
        <span className="adm-line-meta">{meta}</span>
      </span>
      {end && <span className="adm-line-end">{end}</span>}
    </a>
  )
}
