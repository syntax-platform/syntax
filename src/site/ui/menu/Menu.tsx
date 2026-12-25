import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent,
} from 'react'
import { Check } from 'lucide-react'
import { useEscape } from '../../core/escape'
import { Part } from '../../slots/Part'
import { useOverlayPresence } from '../overlayPresence'
import { Sheet } from '../sheet'
import { usePhone } from '../useMedia'
import './menu.css'

const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]):not([data-roving="off"]), [role="menuitemcheckbox"]:not([disabled])'

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface MenuPanelProps {
  open: boolean
  onClose: (restoreFocus?: boolean) => void
  ariaLabel: string
  /** The name over its sheet on a phone, where `ariaLabel` would read oddly on screen. */
  title?: string
  id?: string
  align?: 'start' | 'end'
  /** Where focus goes on opening. "panel" focuses the menu itself, so a pointer opening lights no row but arrows still work. */
  initialFocus?: 'first' | 'last' | 'panel' | 'none'
  anchorRef?: RefObject<HTMLElement | null>
  testId?: string
  className?: string
  /** On a phone too it hangs from its button and is no sheet. A swipe any way closes it. */
  drops?: boolean
  children: ReactNode
}

/** Where the keys go inside a menu: up and down by row, Home and End, and a letter to the next row starting with it. */
function moveInMenu(event: KeyboardEvent<HTMLDivElement>) {
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR))
  if (items.length === 0) return
  const at = items.indexOf(document.activeElement as HTMLElement)
  const go = (item: HTMLElement | undefined) => {
    event.preventDefault()
    item?.focus()
  }
  if (event.key === 'ArrowDown') go(items[at >= 0 ? (at + 1) % items.length : 0])
  else if (event.key === 'ArrowUp') go(items[at >= 0 ? (at - 1 + items.length) % items.length : items.length - 1])
  else if (event.key === 'Home') go(items[0])
  else if (event.key === 'End') go(items[items.length - 1])
  else if (/^[a-z]$/i.test(event.key) && !event.ctrlKey && !event.altKey && !event.metaKey) {
    // Pressing S again goes on from Settings to Sign Out.
    const letter = event.key.toLowerCase()
    const after = [...items.slice(at + 1), ...items.slice(0, at + 1)]
    const next = after.find(item => item.textContent?.trim().toLowerCase().startsWith(letter))
    if (next) go(next)
  }
}

/** A menu under its button on a desk. On a phone it is the shared sheet, or hangs from its button too; a swipe down closes both, like every pop-up. */
export function MenuPanel(props: MenuPanelProps) {
  const isPhone = usePhone()
  return isPhone && !props.drops ? <SheetMenu {...props} /> : <DeskMenu {...props} />
}

function SheetMenu({ open, onClose, ariaLabel, title = ariaLabel, id, align = 'end', testId, className, children }: MenuPanelProps) {
  const rows = useRef<HTMLDivElement>(null)
  return (
    // The sheet gives focus back to the button itself.
    <Sheet open={open} onClose={() => onClose(false)} title={title} initialFocusRef={rows}>
      <Part id="ui.menu@1" model={{ open, align }}>
        <div ref={rows} tabIndex={-1} id={id} role="menu" aria-label={ariaLabel} className={`sx-menu-sheet${className ? ` ${className}` : ''}`} data-testid={testId} onKeyDown={moveInMenu}>
          {children}
        </div>
      </Part>
    </Sheet>
  )
}

function DeskMenu({
  open,
  onClose,
  ariaLabel,
  id,
  align = 'end',
  initialFocus = 'first',
  anchorRef,
  testId,
  className,
  drops = false,
  children,
}: MenuPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const presence = useOverlayPresence<HTMLDivElement>(open)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const scrimRef = useRef<HTMLDivElement>(null)
  const touched = useRef<{ x: number; y: number } | null>(null)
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
      setMaxHeightPx(Math.min(560, available))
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

  useEscape(open, () => {
    const at = document.activeElement
    const shouldRestore = !at || at === document.body || Boolean(panelRef.current?.contains(at))
    onCloseRef.current(shouldRestore)
    if (shouldRestore) anchorRef?.current?.focus()
  })

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (panelRef.current?.contains(target) || target === scrimRef.current) return
      if (anchorRef?.current?.contains(target)) return
      onCloseRef.current(false)
    }

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Tab') {
        // Tab stays in the open menu, from row to row and round again. Escape leaves it.
        const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])
        if (items.length === 0) return
        event.preventDefault()
        const at = items.indexOf(document.activeElement as HTMLElement)
        const next = event.shiftKey ? (at > 0 ? at - 1 : items.length - 1) : (at + 1) % items.length
        items[next]!.focus()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, anchorRef])

  if (!presence.present) return null

  const swipe = drops && {
    onTouchStart: ({ touches }: TouchEvent) => {
      touched.current = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : null
    },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      const [from, to, panel] = [touched.current, changedTouches[0], panelRef.current]
      touched.current = null
      // A menu taller than its room scrolls under the finger instead.
      if (!from || !to || !panel || panel.scrollHeight > panel.clientHeight + 1) return
      if (Math.hypot(to.clientX - from.x, to.clientY - from.y) > 40) onCloseRef.current(false)
    },
  }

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
      {/* It takes the touch that closes the menu, so nothing behind it is pressed. */}
      {drops && <div ref={scrimRef} className="sx-menu-scrim" data-state={presence.state} aria-hidden="true" onClick={() => onCloseRef.current(false)} {...swipe} />}
      <div
        {...swipe}
        ref={node => {
          panelRef.current = node
          presence.setNode(node)
        }}
        id={id}
        role={open ? 'menu' : undefined}
        aria-label={ariaLabel}
        tabIndex={-1}
        className={classes}
        style={style}
        data-state={presence.state}
        data-sx-portal="true"
        data-testid={testId}
        onKeyDown={moveInMenu}
        onAnimationEnd={presence.onAnimationEnd}
      >
        {children}
      </div>
    </Part>
  )
}

/** `sameAsTitle`: the label repeats the panel's name, so a phone's sheet, which shows that name as its title, leaves it out. */
export function MenuGroupLabel({ children, sameAsTitle = false }: { children: ReactNode; sameAsTitle?: boolean }) {
  return (
    <div className={`sx-menu-group-label${sameAsTitle ? ' is-same-as-title' : ''}`} aria-hidden="true">
      {children}
    </div>
  )
}

export interface MenuItemProps {
  icon?: ReactNode
  hint?: ReactNode
  disabled?: boolean
  onSelect: () => void
  onPointerEnter?: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onFocus?: (event: ReactFocusEvent<HTMLButtonElement>) => void
  testId?: string
  /** A row that removes or leaves something reads in the danger colour. */
  danger?: boolean
  children: ReactNode
}

export function MenuItem({
  icon,
  hint,
  disabled,
  onSelect,
  onPointerEnter,
  onFocus,
  testId,
  danger = false,
  children,
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className="sx-menu-item"
      data-tone={danger ? 'danger' : undefined}
      data-testid={testId}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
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
  /** A quiet word or number at the right end. */
  hint?: ReactNode
  children: ReactNode
}

export function MenuRadioItem({
  checked,
  disabled,
  onSelect,
  testId,
  compact = false,
  hint,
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
      {hint !== undefined && <span className="sx-menu-item-hint">{hint}</span>}
    </button>
  )
}

export function MenuSeparator() {
  return <div className="sx-menu-separator" role="separator" />
}
