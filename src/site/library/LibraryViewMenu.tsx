import { useMemo } from 'react'
import { FilterMenu, type FilterMenuGroup } from '../ui/menu/FilterMenu'
import { getOrderLabel, ORDER_OPTIONS, type LibraryOrder } from './libraryModel'

/** The value of the "All Subjects" row. */
const ALL_SUBJECTS = ''

/**
 * The Library's filter button: the subjects (owner 12-09: moved here from the
 * strip, a little smaller) and the order. The strip keeps the progress choices.
 */
export interface LibraryViewMenuProps {
  activeOrder: LibraryOrder
  onSelectOrder: (order: LibraryOrder) => void
  /** Empty when the Library holds fewer than two subjects: no Subject group. */
  subjects: readonly string[]
  activeSubject: string | null
  onSelectSubject: (subject: string | null) => void
}

/** Built on the shared FilterMenu, which Profile's Learning activity uses for its course filter. */
export function LibraryViewMenu({
  activeOrder,
  onSelectOrder,
  subjects,
  activeSubject,
  onSelectSubject,
}: LibraryViewMenuProps) {
  const orderLabel = getOrderLabel(activeOrder)
  const groups = useMemo(() => {
    const list: FilterMenuGroup<string>[] = []
    if (subjects.length > 0) {
      list.push({
        label: 'Subject',
        compact: true,
        itemTestIdPrefix: 'library-subject',
        options: [
          { value: ALL_SUBJECTS, label: 'All Subjects' },
          ...subjects.map(subject => ({ value: subject, label: subject })),
        ],
        value: activeSubject ?? ALL_SUBJECTS,
        onSelect: next => onSelectSubject(next === ALL_SUBJECTS ? null : next),
      })
    }
    list.push({
      label: 'Order',
      itemTestIdPrefix: 'library-order',
      options: ORDER_OPTIONS.map(option => ({ value: option.id, label: option.label })),
      value: activeOrder,
      onSelect: next => onSelectOrder(next as LibraryOrder),
    })
    return list
  }, [subjects, activeSubject, onSelectSubject, activeOrder, onSelectOrder])

  // A chosen subject shows on the button, with an "x" beside it to clear it.
  const triggerLabel = activeSubject ?? orderLabel
  const triggerAriaLabel = activeSubject
    ? `Filter and order: ${activeSubject}, ${orderLabel}`
    : subjects.length > 0
      ? `Filter and order: All Subjects, ${orderLabel}`
      : `Order: ${orderLabel}`

  return (
    <FilterMenu
      className="sx-lib-menu-wrap"
      triggerClassName="sx-lib-menu-trigger"
      triggerLabel={triggerLabel}
      triggerAriaLabel={triggerAriaLabel}
      filtered={activeSubject !== null}
      ariaLabel={subjects.length > 0 ? 'Filter and order' : 'Order'}
      groups={groups}
      align="end"
      testId="library-view-menu"
      triggerTestId="library-menu-trigger"
      panelTestId="library-menu-dropdown"
      onClear={() => onSelectSubject(null)}
      clearLabel="Show all subjects"
      clearTestId="library-subject-clear"
    />
  )
}
