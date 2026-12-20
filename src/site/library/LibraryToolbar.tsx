import { ArrowUpDown, BadgeCheck } from 'lucide-react'
import { BrowseAllButton } from './BrowseAllButton'
import { Part } from '../slots/Part'
import { usePhone } from '../ui/useMedia'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { SearchBox } from '../ui/searchBox'
import type { ChoiceGroup } from './choices'

const ANY = 'any'

export interface LibraryToolbarProps {
  query: string
  onQuery: (query: string) => void
  /** How far along, subject, where it came from and bundles, whichever of them there are, in one menu. */
  narrowings: readonly ChoiceGroup[]
  onClearNarrowings: () => void
  /** Null when the list keeps an order of its own, as a bundle does. */
  sort: { value: string; options: ReadonlyArray<{ id: string; label: string }>; onPick: (id: string) => void } | null
  /** Only the lessons Syntax made, on and off with one press. */
  officialOnly: boolean
  onOfficialOnly: () => void
  onNavigate: (path: string) => void
}

/**
 * Everything that decides which covers show, each one press away and each at work the moment it is pressed, then
 * Browse All at the row's end, where more lessons are found.
 */
export function LibraryToolbar({ query, onQuery, narrowings, onClearNarrowings, sort, officialOnly, onOfficialOnly, onNavigate }: LibraryToolbarProps) {
  // A phone's row holds four round buttons too, so the search's name is one word there.
  const isPhone = usePhone()
  const sortLabel = sort?.options.find(option => option.id === sort.value)?.label ?? ''
  const chosen = narrowings.flatMap(group => group.items.find(item => item.key === group.active)?.label ?? [])
  const resting = 'Everything'
  const label = chosen.length > 0 ? chosen.join(', ') : resting

  return (
    <div className="sx-library-bar">
      <div className="sx-library-tools">
        <SearchBox className="sx-library-search" value={query} onChange={onQuery} label={isPhone ? 'Search' : 'Search Courses'} testId="library-search-input" />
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
                { value: ANY, label: group.key === 'subject' ? 'All Subjects' : group.key === 'progress' ? 'Any Progress' : 'Any' },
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
        <button
          type="button"
          className="sx-library-official sx-pressable"
          aria-pressed={officialOnly}
          title="Official Only"
          data-testid="library-official-only"
          onClick={onOfficialOnly}
        >
          <BadgeCheck size={17} strokeWidth={2.2} aria-hidden="true" />
          <span className="sx-library-official-words">Official</span>
        </button>
        <Part id="library.add-button@1" model={{ onNavigate }}>
          <BrowseAllButton onPress={() => onNavigate('/settings/community')} />
        </Part>
      </div>
    </div>
  )
}
