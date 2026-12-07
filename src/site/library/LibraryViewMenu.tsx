import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { getOrderLabel, ORDER_OPTIONS, type LibraryOrder } from './libraryModel'

export interface LibraryViewMenuProps {
  subjects: readonly string[]
  activeSubject: string | null
  activeOrder: LibraryOrder
  onSelectSubject: (subject: string | null) => void
  onSelectOrder: (order: LibraryOrder) => void
}

type MenuActionItem =
  | { kind: 'subject'; id: string | null; label: string; checked: boolean }
  | { kind: 'order'; id: LibraryOrder; label: string; checked: boolean }

export function LibraryViewMenu({
  subjects,
  activeSubject,
  activeOrder,
  onSelectSubject,
  onSelectOrder,
}: LibraryViewMenuProps) {
  const [open, setOpen] = useState(false)
  const [focusIndex, setFocusIndex] = useState<number>(0)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const menuId = useId()

  const showSubjects = subjects.length >= 2

  const items = useMemo<MenuActionItem[]>(() => {
    const result: MenuActionItem[] = []
    if (showSubjects) {
      result.push({
        kind: 'subject',
        id: null,
        label: 'All subjects',
        checked: activeSubject === null,
      })
      for (const subject of subjects) {
        result.push({
          kind: 'subject',
          id: subject,
          label: subject,
          checked: activeSubject === subject,
        })
      }
    }
    for (const option of ORDER_OPTIONS) {
      result.push({
        kind: 'order',
        id: option.id,
        label: option.label,
        checked: activeOrder === option.id,
      })
    }
    return result
  }, [showSubjects, subjects, activeSubject, activeOrder])

  const closeMenu = useCallback((returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus())
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        closeMenu(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open, closeMenu])

  useEffect(() => {
    if (!open) return
    const target = itemRefs.current[focusIndex]
    target?.focus()
  }, [open, focusIndex])

  const openMenuAt = (index: number) => {
    const safeIndex = Math.max(0, Math.min(items.length - 1, index))
    setFocusIndex(safeIndex)
    setOpen(true)
  }

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) {
        closeMenu(true)
      } else {
        openMenuAt(0)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openMenuAt(items.length - 1)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeMenu(true)
    }
  }

  const activateItem = (item: MenuActionItem) => {
    if (item.kind === 'subject') {
      onSelectSubject(item.id)
    } else {
      onSelectOrder(item.id)
    }
    closeMenu(true)
  }

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(true)
      return
    }
    if (event.key === 'Tab') {
      closeMenu(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setFocusIndex(prev => (prev + 1) % items.length)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setFocusIndex(prev => (prev - 1 + items.length) % items.length)
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      setFocusIndex(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      setFocusIndex(items.length - 1)
    }
  }

  const orderLabel = getOrderLabel(activeOrder)
  const triggerText = activeSubject ? `${activeSubject}, ${orderLabel}` : `Order: ${orderLabel}`

  const subjectItemsCount = showSubjects ? subjects.length + 1 : 0

  return (
    <div ref={wrapRef} className="sx-lib-menu-wrap" data-testid="library-view-menu">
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
            openMenuAt(0)
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <svg
          width="15"
          height="15"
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
          size={14}
          strokeWidth={2.2}
          className={`sx-lib-menu-chev${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={showSubjects ? 'Subject and order' : 'Order'}
          className="sx-lib-dropdown"
          data-testid="library-menu-dropdown"
          onKeyDown={handleMenuKeyDown}
        >
          {showSubjects && (
            <>
              <div className="sx-lib-menu-group" aria-hidden="true">
                Subject
              </div>
              {items.slice(0, subjectItemsCount).map((item, idx) => (
                <button
                  key={`subj:${item.id ?? 'all'}`}
                  ref={el => {
                    itemRefs.current[idx] = el
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={item.checked}
                  tabIndex={focusIndex === idx ? 0 : -1}
                  className="sx-lib-menu-item"
                  data-menu-subject={item.id ?? 'all'}
                  onClick={() => activateItem(item)}
                  onMouseEnter={() => setFocusIndex(idx)}
                >
                  <Check size={15} strokeWidth={2.4} className="sx-lib-menu-check" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
              <div className="sx-lib-menu-sep" role="separator" />
            </>
          )}

          <div className="sx-lib-menu-group" aria-hidden="true">
            Order
          </div>
          {items.slice(subjectItemsCount).map((item, offset) => {
            const idx = subjectItemsCount + offset
            return (
              <button
                key={`order:${item.id}`}
                ref={el => {
                  itemRefs.current[idx] = el
                }}
                type="button"
                role="menuitemradio"
                aria-checked={item.checked}
                tabIndex={focusIndex === idx ? 0 : -1}
                className="sx-lib-menu-item"
                data-menu-order={item.id}
                onClick={() => activateItem(item)}
                onMouseEnter={() => setFocusIndex(idx)}
              >
                <Check size={15} strokeWidth={2.4} className="sx-lib-menu-check" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
