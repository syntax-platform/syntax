import {
  useCallback,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { MenuGroupLabel, MenuPanel, MenuRadioItem } from '../ui/menu'
import { getOrderLabel, ORDER_OPTIONS, type LibraryOrder } from './libraryModel'

/** The one control that orders the Library. Subjects live on the strip (map 8). */
export interface LibraryViewMenuProps {
  activeOrder: LibraryOrder
  onSelectOrder: (order: LibraryOrder) => void
}

export function LibraryViewMenu({ activeOrder, onSelectOrder }: LibraryViewMenuProps) {
  const [open, setOpen] = useState(false)
  const [initialFocusEdge, setInitialFocusEdge] = useState<'first' | 'last'>('first')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false)
    setInitialFocusEdge('first')
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus())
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
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeMenu(true)
    }
  }

  const orderLabel = getOrderLabel(activeOrder)

  return (
    <div
      className="sx-lib-menu-wrap"
      data-testid="library-view-menu"
    >
      <button
        ref={triggerRef}
        type="button"
        className="sx-lib-menu-trigger sx-pressable"
        aria-label={`Order: ${orderLabel}`}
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
        <span className="sx-lib-menu-trigger-label">{orderLabel}</span>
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
        initialFocus={initialFocusEdge}
        anchorRef={triggerRef}
        ariaLabel="Order"
        testId="library-menu-dropdown"
      >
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
