import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { SideNav, type SideItem } from '../ui/page'
import { Sheet } from '../ui/sheet'

/** One list in the side column. Picking what is already picked lets go of it. */
export interface FilterGroup {
  key: string
  heading?: string
  items: SideItem[]
  active: string | null
  onPick: (key: string) => void
}

export function FilterGroups({ groups }: { groups: readonly FilterGroup[] }) {
  return groups.map(group => (
    <SideNav
      key={group.key}
      label={group.heading ?? 'Show'}
      heading={group.heading}
      items={group.items}
      active={group.active}
      onPick={group.onPick}
      testId={`library-filter-${group.key}`}
    />
  ))
}

/** The same filters where there is no room for a side column. */
export function FilterSheet({
  open,
  groups,
  filterCount,
  shownCount,
  onClear,
  onClose,
}: {
  open: boolean
  groups: readonly FilterGroup[]
  filterCount: number
  shownCount: number
  onClear: () => void
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Filter" testId="library-filter-sheet">
      <div className="sx-library-filters">
        <FilterGroups groups={groups} />
      </div>
      <div className="sx-library-sheet-foot">
        <Button variant="quiet" disabled={filterCount === 0} data-testid="library-filter-clear" onClick={onClear}>
          Clear All
        </Button>
        <Key size="small" width="full" data-testid="library-filter-show" onClick={onClose}>
          Show {shownCount} {shownCount === 1 ? 'Lesson' : 'Lessons'}
        </Key>
      </div>
    </Sheet>
  )
}
