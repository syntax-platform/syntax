import { useMemo } from 'react'
import { FilterMenu, type FilterMenuGroup } from '../ui/menu/FilterMenu'
import { getOrderLabel, ORDER_OPTIONS, type LibraryOrder } from './libraryModel'

/** The one control that orders the Library. Subjects live on the strip (map 8). */
export interface LibraryViewMenuProps {
  activeOrder: LibraryOrder
  onSelectOrder: (order: LibraryOrder) => void
}

/** Built on the shared FilterMenu, which Profile's Learning activity uses for its course filter. */
export function LibraryViewMenu({ activeOrder, onSelectOrder }: LibraryViewMenuProps) {
  const orderLabel = getOrderLabel(activeOrder)
  const groups = useMemo<FilterMenuGroup<LibraryOrder>[]>(
    () => [
      {
        label: 'Order',
        options: ORDER_OPTIONS.map(option => ({ value: option.id, label: option.label })),
        value: activeOrder,
        onSelect: onSelectOrder,
      },
    ],
    [activeOrder, onSelectOrder],
  )

  return (
    <FilterMenu
      className="sx-lib-menu-wrap"
      triggerClassName="sx-lib-menu-trigger"
      triggerLabel={orderLabel}
      triggerAriaLabel={`Order: ${orderLabel}`}
      ariaLabel="Order"
      groups={groups}
      align="end"
      testId="library-view-menu"
      triggerTestId="library-menu-trigger"
      panelTestId="library-menu-dropdown"
    />
  )
}
