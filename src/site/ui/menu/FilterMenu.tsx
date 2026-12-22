import { Fragment, useCallback, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { MenuGroupLabel, MenuPanel, MenuRadioItem, MenuSeparator } from './Menu'
import './menu.css'

export interface FilterMenuOption<T extends string> {
  value: T
  label: string
  /** How many it leaves, at the row's right end. */
  count?: number
}

export interface FilterMenuGroup<T extends string> {
  /** Short group heading inside the panel ("Subject", "Order", "Course"). */
  label: string
  options: readonly FilterMenuOption<T>[]
  value: T
  onSelect: (next: T) => void
  /** Optional test id prefix for each radio item (`${prefix}-${value}`). */
  itemTestIdPrefix?: string
  /** Smaller rows, for a long list (the Library's subjects). */
  compact?: boolean
}

export interface FilterMenuProps {
  /** Words on the trigger ("Recently Opened", "All Courses"). */
  triggerLabel: string
  /** Spoken name of the trigger when the words alone are not enough ("Order: Name"). */
  triggerAriaLabel?: string
  /** Marks the trigger as narrowing the view (tinted fill, ink text). */
  filtered?: boolean
  /** Panel's accessible name. */
  ariaLabel: string
  // Each group keeps its own value type.
  groups: readonly FilterMenuGroup<any>[]
  align?: 'start' | 'end'
  disabled?: boolean
  className?: string
  triggerClassName?: string
  testId?: string
  triggerTestId?: string
  panelTestId?: string
  icon?: ReactNode
  /**
   * A small "x" beside the trigger that clears what narrows the view, shown
   * only while `filtered` (the Library's chosen subject).
   */
  onClear?: () => void
  /** Spoken name of the clear button ("Show all subjects"). */
  clearLabel?: string
  clearTestId?: string
}

const FILTER_ICON = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 7h16M7 12h10M10 17h4" />
  </svg>
)

/**
 * The Library's filter and order control, shared: a quiet trigger (funnel
 * lines, words, chevron) that opens a menu of radio groups. The Library uses
 * it for Subject and Order; Profile's Learning activity uses it for Course.
 * Each group is a named group of radio rows, so a screen reader hears
 * "Subject" or "Order" before the choices.
 */
export function FilterMenu({
  triggerLabel,
  triggerAriaLabel,
  filtered = false,
  ariaLabel,
  groups,
  align = 'end',
  disabled = false,
  className,
  triggerClassName,
  testId,
  triggerTestId,
  panelTestId,
  icon = FILTER_ICON,
  onClear,
  clearLabel = 'Clear',
  clearTestId,
}: FilterMenuProps) {
  const showClear = filtered && onClear !== undefined
  const [open, setOpen] = useState(false)
  const [initialFocusEdge, setInitialFocusEdge] = useState<'first' | 'last'>('first')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false)
    setInitialFocusEdge('first')
    if (returnFocus) {
      requestAnimationFrame(() => {
        const at = document.activeElement
        if (!at || at === document.body || at === triggerRef.current || Boolean(at.closest?.('[role="menu"]'))) {
          triggerRef.current?.focus()
        }
      })
    }
  }, [])

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) {
        closeMenu(true)
      } else {
        setInitialFocusEdge('first')
        setOpen(true)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setInitialFocusEdge('last')
      setOpen(true)
    }
  }

  return (
    <div
      className={`sx-filter-menu${showClear ? ' has-clear' : ''}${className ? ` ${className}` : ''}`}
      data-testid={testId}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`sx-filter-trigger sx-pressable${filtered ? ' is-filtered' : ''}${
          triggerClassName ? ` ${triggerClassName}` : ''
        }`}
        aria-label={triggerAriaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        data-testid={triggerTestId}
        onClick={() => {
          if (open) {
            closeMenu(false)
          } else {
            setInitialFocusEdge('first')
            setOpen(true)
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        {icon}
        <span className="sx-filter-trigger-label">{triggerLabel}</span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`sx-filter-chev${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {showClear && (
        <button
          type="button"
          className="sx-filter-clear sx-pressable"
          aria-label={clearLabel}
          data-testid={clearTestId}
          onClick={() => {
            onClear?.()
            triggerRef.current?.focus()
          }}
        >
          <X size={14} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}

      <MenuPanel
        open={open}
        onClose={closeMenu}
        id={menuId}
        align={align}
        initialFocus={initialFocusEdge}
        anchorRef={triggerRef}
        ariaLabel={ariaLabel}
        testId={panelTestId}
        className="sx-filter-panel"
      >
        {groups.map((group, groupIndex) => (
          <Fragment key={group.label}>
            {groupIndex > 0 && <MenuSeparator />}
            <MenuGroupLabel sameAsTitle={groups.length === 1 && group.label === ariaLabel}>{group.label}</MenuGroupLabel>
            <div
              role="group"
              aria-label={group.label}
              className={`sx-filter-group${group.compact ? ' is-compact' : ''}`}
            >
            {group.options.map(option => (
              <MenuRadioItem
                key={`${group.label}:${option.value}`}
                compact={group.compact}
                hint={option.count}
                checked={group.value === option.value}
                testId={group.itemTestIdPrefix ? `${group.itemTestIdPrefix}-${option.value}` : undefined}
                onSelect={() => {
                  group.onSelect(option.value)
                  closeMenu(true)
                }}
              >
                {option.label}
              </MenuRadioItem>
            ))}
            </div>
          </Fragment>
        ))}
      </MenuPanel>
    </div>
  )
}
