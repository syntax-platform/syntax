import { createContext, useContext, useLayoutEffect, useRef, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { movePill } from './glide'
import { Plate } from './Plate'
import './tabs.css'

const ActiveTab = createContext<{ active: string | null; pillTestId?: string }>({ active: null })

export interface TabsProps extends HTMLAttributes<HTMLElement> {
  /** The tab you are on. Null when you are on none of them. */
  active: string | null
  as?: 'div' | 'nav'
  rowRef?: RefObject<HTMLElement | null>
  pillTestId?: string
}

/** Left, Right, Home and End move between the tabs of one row. In a right-to-left page Left is onward. */
function moveFocus(event: KeyboardEvent<HTMLElement>): void {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const row = event.currentTarget
  const tabs = Array.from(row.querySelectorAll<HTMLElement>('[data-tab]:not(:disabled, [inert], [aria-disabled="true"])'))
  const at = tabs.indexOf(document.activeElement as HTMLElement)
  const on = getComputedStyle(row).direction === 'rtl' ? -1 : 1
  const to = { ArrowLeft: at - on, ArrowRight: at + on, Home: 0, End: tabs.length - 1 }[event.key]
  if (at === -1 || to === undefined) return
  event.preventDefault()
  tabs[(to + tabs.length) % tabs.length]?.focus()
}

/**
 * A row of tabs with one raised pill. Every `Tab` holds a pill of its own and only the active one shows, so the pill
 * is under the right tab at any size, zoom or font without being measured. When `active` changes, the new one glides
 * in from where the old one was seen.
 */
export function Tabs({ active, as: Row = 'div', rowRef, pillTestId, onKeyDown, children, ...rest }: TabsProps) {
  const ownRef = useRef<HTMLElement>(null)
  const ref = rowRef ?? ownRef
  const last = useRef(active)

  useLayoutEffect(() => {
    const before = last.current
    last.current = active
    if (before === active) return
    const pills = Array.from(ref.current?.querySelectorAll<HTMLElement>('[data-tab] > .sx-tab-pill') ?? [])
    const pillOf = (tab: string | null) => pills.find(pill => pill.parentElement!.dataset.tab === tab)
    movePill(pillOf(before), pillOf(active))
  }, [active, ref])

  return (
    <ActiveTab value={{ active, pillTestId }}>
      <Row
        {...rest}
        ref={ref as RefObject<HTMLDivElement | null>}
        onKeyDown={event => {
          moveFocus(event)
          onKeyDown?.(event)
        }}
      >
        {children}
      </Row>
    </ActiveTab>
  )
}

export interface TabProps extends Omit<HTMLAttributes<HTMLElement>, 'onClick'> {
  value: string
  /** With an address it is a link, and a press with a modifier key is left to the browser. Without, it is a button. */
  href?: string
  onPick: () => void
  disabled?: boolean
  children: ReactNode
}

export function Tab({ value, href, onPick, disabled, children, ...rest }: TabProps) {
  const { active, pillTestId } = useContext(ActiveTab)
  const on = active === value
  const inside = (
    <>
      <Plate className="sx-tab-pill" data-testid={on ? pillTestId : undefined} />
      {children}
    </>
  )
  if (href === undefined) {
    return (
      <button type="button" data-tab={value} data-active={on || undefined} aria-pressed={on} disabled={disabled} {...rest} onClick={onPick}>
        {inside}
      </button>
    )
  }
  // A press already handled, or with a modifier key or another button (open in a new tab), is not ours.
  const press = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (!disabled) onPick()
  }
  return (
    <a
      href={href}
      data-tab={value}
      data-active={on || undefined}
      aria-current={on ? 'page' : undefined}
      aria-disabled={disabled || undefined}
      {...rest}
      onClick={press}
    >
      {inside}
    </a>
  )
}
