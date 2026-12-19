import { ArrowUpDown } from 'lucide-react'
import { CapsuleControl } from '../components/capsule/CapsuleControl'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { SearchBox } from '../ui/searchBox'
import type { ChoiceGroup } from './choices'

const ANY = 'any'

export interface LibraryToolbarProps {
  query: string
  onQuery: (query: string) => void
  /** How far along: the row of choices that is always in view, with how many each one leaves. */
  progress: ChoiceGroup
  /** Subject, where it came from and bundles, whichever of them there are, in one menu. */
  narrowings: readonly ChoiceGroup[]
  onClearNarrowings: () => void
  /** Null when the list keeps an order of its own, as a bundle does. */
  sort: { value: string; options: ReadonlyArray<{ id: string; label: string }>; onPick: (id: string) => void } | null
}

/** Everything that decides which covers show, each one press away and each at work the moment it is pressed. */
export function LibraryToolbar({ query, onQuery, progress, narrowings, onClearNarrowings, sort }: LibraryToolbarProps) {
  const sortLabel = sort?.options.find(option => option.id === sort.value)?.label ?? ''
  const chosen = narrowings.flatMap(group => group.items.find(item => item.key === group.active)?.label ?? [])
  const resting = narrowings[0]?.key === 'subject' ? 'All Subjects' : 'Everything'
  const label = chosen.length > 0 ? chosen.join(', ') : resting

  return (
    <div className="sx-library-bar">
      <CapsuleControl
        className="sx-library-progress"
        choices={progress.items.map(item => ({ value: item.key, label: item.label, count: item.count }))}
        value={progress.active ?? 'all'}
        onChange={progress.onPick}
        ariaLabel="Show"
        testId="library-progress"
      />
      <div className="sx-library-tools">
        <SearchBox className="sx-library-search" value={query} onChange={onQuery} label="Search Lessons" testId="library-search-input" />
        {narrowings.length > 0 && (
          <FilterMenu
            className="sx-tool-menu"
            triggerLabel={label}
            triggerAriaLabel={`Filter: ${label}`}
            filtered={chosen.length > 0}
            onClear={onClearNarrowings}
            clearLabel="Show Everything"
            clearTestId="library-filter-clear"
            ariaLabel="Filter"
            triggerTestId="library-filter"
            groups={narrowings.map(group => ({
              label: group.heading,
              value: group.active ?? ANY,
              options: [
                { value: ANY, label: group.key === 'subject' ? 'All Subjects' : 'Any' },
                ...group.items.map(item => ({ value: item.key, label: item.label, count: item.count })),
              ],
              onSelect: (next: string) => {
                // Picking what is picked lets go of it, so Any lets go of whatever is.
                if (next !== ANY) group.onPick(next)
                else if (group.active) group.onPick(group.active)
              },
              itemTestIdPrefix: `library-${group.key}`,
            }))}
          />
        )}
        {sort && (
          <FilterMenu
            className="sx-tool-menu"
            icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
            triggerLabel={sortLabel}
            triggerAriaLabel={`Sort: ${sortLabel}`}
            ariaLabel="Sort"
            triggerTestId="library-sort"
            groups={[{
              label: 'Sort',
              value: sort.value,
              options: sort.options.map(option => ({ value: option.id, label: option.label })),
              onSelect: sort.onPick,
              itemTestIdPrefix: 'library-sort',
            }]}
          />
        )}
      </div>
    </div>
  )
}
