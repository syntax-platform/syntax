import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { Check } from 'lucide-react'
import { Part } from '../../slots/Part'
import { useOverlayPresence } from '../overlayPresence'
import './menu.css'

const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]):not([data-roving="off"]), [role="menuitemcheckbox"]:not([disabled])'

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface MenuPanelProps {
  open: boolean
  onClose: (restoreFocus?: boolean) => void
  ariaLabel: string
  id?: string
  align?: 'start' | 'end'
  /** Where focus goes on opening. "panel" focuses the menu itself, so a pointer opening lights no row but arrows still work. */
  initialFocus?: 'first' | 'last' | 'panel' | 'none'
  anchorRef?: RefObject<HTMLElement | null>
  testId?: string
  className?: string
  children: ReactNode
}

export function MenuPanel({
  open,
  onClose,
  ariaLabel,
  id,
  align = 'end',
  initialFocus = 'first',
  anchorRef,
  testId,
  className,
  children,
}: MenuPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const presence = useOverlayPresence<HTMLDivElement>(open)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [maxHeightPx, setMaxHeightPx] = useState<number | null>(null)

  useIsomorphicLayoutEffect(() => {
    if (!open || typeof window === 'undefined') {
      setMaxHeightPx(null)
      return
    }
    const anchor = anchorRef?.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    // Bound popup height to available viewport below the trigger with 16px outer clearance (C25).
    const available = Math.floor(window.innerHeight - rect.bottom - 22)
    if (available > 120) {
      setMaxHeightPx(Math.min(440, available))
    } else {
      setMaxHeightPx(Math.max(120, Math.floor(window.innerHeight - 32)))
    }
  }, [open, anchorRef])

  useEffect(() => {
    if (!open || initialFocus === 'none') return
    const panel = panelRef.current
    if (!panel) return
    if (initialFocus === 'panel') {
      panel.focus()
      return
    }
    const items = Array.from(panel.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR))
    if (items.length === 0) return
    const target = initialFocus === 'last' ? items[items.length - 1] : items[0]
    target?.focus()
  }, [open, initialFocus])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (panelRef.current?.contains(target)) return
      if (anchorRef?.current?.contains(target)) return
      onCloseRef.current(false)
    }

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current(true)
        anchorRef?.current?.focus()
      } else if (event.key === 'Tab') {
        onCloseRef.current(false)
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, anchorRef])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const panel = panelRef.current
    if (!panel) return
    const items = Array.from(panel.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR))
    if (items.length === 0) return

    const currentIndex = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0
      items[next]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const next = currentIndex >= 0 ? (currentIndex - 1 + items.length) % items.length : items.length - 1
      items[next]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1]?.focus()
    } else if (/^[a-z]$/i.test(event.key) && !event.ctrlKey && !event.altKey && !event.metaKey) {
      // A letter moves to the next row that starts with it, so pressing S again goes on from Settings to Sign Out.
      const letter = event.key.toLowerCase()
      for (let step = 1; step <= items.length; step++) {
        const item = items[(currentIndex + step) % items.length]
        if (item?.textContent?.trim().toLowerCase().startsWith(letter)) {
          event.preventDefault()
          item.focus()
          return
        }
      }
    }
  }

  if (!presence.present) return null

  const classes = [
    'sx-menu-panel',
    align === 'start' ? 'is-align-start' : 'is-align-end',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  // The room below the trigger, as a value menu.css takes the smaller of, so a placement can add its own limit.
  const style = maxHeightPx ? ({ '--sx-menu-room': `${maxHeightPx}px` } as CSSProperties) : undefined

  return (
    <Part id="ui.menu@1" model={{ open, align }}>
      <div
        ref={node => {
          panelRef.current = node
          presence.setNode(node)
        }}
        id={id}
        role="menu"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={classes}
        style={style}
        data-state={presence.state}
        data-sx-portal="true"
        data-testid={testId}
        onKeyDown={handleKeyDown}
        onAnimationEnd={presence.onAnimationEnd}
      >
        {children}
      </div>
    </Part>
  )
}

export function MenuGroupLabel({ children }: { children: ReactNode }) {
  return (
    <div className="sx-menu-group-label" aria-hidden="true">
      {children}
    </div>
  )
}

export interface MenuItemProps {
  icon?: ReactNode
  hint?: ReactNode
  disabled?: boolean
  onSelect: () => void
  testId?: string
  /** A row that removes or leaves something reads in the danger colour. */
  danger?: boolean
  children: ReactNode
}

export function MenuItem({ icon, hint, disabled, onSelect, testId, danger = false, children }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className="sx-menu-item"
      data-tone={danger ? 'danger' : undefined}
      data-testid={testId}
      onClick={() => {
        if (!disabled) onSelect()
      }}
    >
      {icon !== undefined && (
        <span className="sx-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="sx-menu-item-label">{children}</span>
      {hint !== undefined && <span className="sx-menu-item-hint">{hint}</span>}
    </button>
  )
}

export interface MenuRadioItemProps {
  checked: boolean
  disabled?: boolean
  onSelect: () => void
  testId?: string
  /** A smaller row, for long lists such as the Library's subjects. */
  compact?: boolean
  children: ReactNode
}

export function MenuRadioItem({
  checked,
  disabled,
  onSelect,
  testId,
  compact = false,
  children,
}: MenuRadioItemProps) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      disabled={disabled}
      className={`sx-menu-item${compact ? ' is-compact' : ''}`}
      data-testid={testId}
      onClick={() => {
        if (!disabled) onSelect()
      }}
    >
      <span className="sx-menu-item-icon" aria-hidden="true">
        {checked ? <Check size={16} strokeWidth={2} /> : null}
      </span>
      <span className="sx-menu-item-label">{children}</span>
    </button>
  )
}

export function MenuSeparator() {
  return <div className="sx-menu-separator" role="separator" />
}
