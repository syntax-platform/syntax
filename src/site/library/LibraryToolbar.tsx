import { ArrowUpDown, BadgeCheck } from 'lucide-react'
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
  /** Only the courses Syntax made, on and off with one press. */
  officialOnly: boolean
  onOfficialOnly: () => void
  /** Something is searched for or held back, so the tools stay in sight on a desk. */
  inUse: boolean
}

/**
 * Everything that decides which covers show, on one soft plate at the right end of the title's row, each one press
 * away and each at work the moment it is pressed. On a desk the plate rests out of sight until the pointer comes to
 * the title's row or the keyboard reaches it (library.css); a screen reader always finds it.
 */
export function LibraryToolbar({ query, onQuery, narrowings, onClearNarrowings, sort, officialOnly, onOfficialOnly, inUse }: LibraryToolbarProps) {
  // A phone's row holds four round buttons too, so the search's name is one word there.
  const isPhone = usePhone()
  const sortLabel = sort?.options.find(option => option.id === sort.value)?.label ?? ''
  const chosen = narrowings.flatMap(group => group.items.find(item => item.key === group.active)?.label ?? [])
  const resting = 'Everything'
  const label = chosen.length > 0 ? chosen.join(', ') : resting

  return (
    <div className="sx-library-tools" role="group" aria-label="Find in Your Library" data-in-use={inUse || undefined}>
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
      {/* The check alone, as on every official cover: its name is read out and shown under the pointer. */}
      <button
        type="button"
        className="sx-library-official"
        aria-pressed={officialOnly}
        aria-label="Official Only"
        title="Official Only"
        data-testid="library-official-only"
        onClick={onOfficialOnly}
      >
        <BadgeCheck size={19} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  )
}
