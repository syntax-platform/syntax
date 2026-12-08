import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ChevronDown } from 'lucide-react'
import {
  MenuGroupLabel,
  MenuPanel,
  MenuRadioItem,
  MenuSeparator,
} from '../ui/menu'
import { getOrderLabel, ORDER_OPTIONS, type LibraryOrder } from './libraryModel'

export interface LibraryViewMenuProps {
  subjects: readonly string[]
  activeSubject: string | null
  activeOrder: LibraryOrder
  onSelectSubject: (subject: string | null) => void
  onSelectOrder: (order: LibraryOrder) => void
}

export function LibraryViewMenu({
  subjects,
  activeSubject,
  activeOrder,
  onSelectSubject,
  onSelectOrder,
}: LibraryViewMenuProps) {
  const [open, setOpen] = useState(false)
  const [initialFocusEdge, setInitialFocusEdge] = useState<'first' | 'last' | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const showSubjects = subjects.length >= 2

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false)
    setInitialFocusEdge(null)
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus())
    }
  }, [])

  // Focus the requested edge item when opened via keyboard.
  useEffect(() => {
    if (!open || !initialFocusEdge) return
    const panel = wrapRef.current?.querySelector<HTMLElement>('[role="menu"]')
    if (!panel) return
    const items = Array.from(
      panel.querySelectorAll<HTMLElement>('[role="menuitemradio"]:not([disabled])'),
    )
    if (items.length === 0) return
    const target = initialFocusEdge === 'last' ? items[items.length - 1] : items[0]
    target?.focus()
    setInitialFocusEdge(null)
  }, [open, initialFocusEdge])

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
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeMenu(true)
    }
  }

  const handleWrapKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (open && event.key === 'Tab') {
      closeMenu(false)
    }
  }

  const orderLabel = getOrderLabel(activeOrder)
  const triggerText = activeSubject ? `${activeSubject}, ${orderLabel}` : `Order: ${orderLabel}`

  return (
    <div
      ref={wrapRef}
      className="sx-lib-menu-wrap"
      data-testid="library-view-menu"
      onKeyDown={handleWrapKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`sx-lib-menu-trigger sx-pressable${activeSubject ? ' is-filtered' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-testid="library-menu-trigger"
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
        <span className="sx-lib-menu-trigger-label">{triggerText}</span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`sx-lib-menu-chev${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      <MenuPanel
        open={open}
        onClose={closeMenu}
        id={menuId}
        align="end"
        anchorRef={triggerRef}
        ariaLabel={showSubjects ? 'Subject and order' : 'Order'}
        testId="library-menu-dropdown"
      >
        {showSubjects && (
          <>
            <MenuGroupLabel>Subject</MenuGroupLabel>
            <MenuRadioItem
              checked={activeSubject === null}
              onSelect={() => {
                onSelectSubject(null)
                closeMenu(true)
              }}
            >
              All subjects
            </MenuRadioItem>
            {subjects.map(subject => (
              <MenuRadioItem
                key={`subj:${subject}`}
                checked={activeSubject === subject}
                onSelect={() => {
                  onSelectSubject(subject)
                  closeMenu(true)
                }}
              >
                {subject}
              </MenuRadioItem>
            ))}
            <MenuSeparator />
          </>
        )}

        <MenuGroupLabel>Order</MenuGroupLabel>
        {ORDER_OPTIONS.map(option => (
          <MenuRadioItem
            key={`order:${option.id}`}
            checked={activeOrder === option.id}
            onSelect={() => {
              onSelectOrder(option.id)
              closeMenu(true)
            }}
          >
            {option.label}
          </MenuRadioItem>
        ))}
      </MenuPanel>
    </div>
  )
}
