import { useRef } from 'react'
import { ArrowUpDown, ListFilter, Search, X } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { TextInput } from '../ui/action'
import { FilterMenu } from '../ui/menu/FilterMenu'
import type { LibraryView } from './useLibraryVisit'

const VIEWS: readonly CapsuleChoice<LibraryView>[] = [
  { value: 'yours', label: 'Yours' },
  { value: 'community', label: 'Community' },
]

export interface SortChoice {
  value: string
  options: ReadonlyArray<{ id: string; label: string }>
  onPick: (id: string) => void
}

export interface LibraryToolbarProps {
  view: LibraryView
  onView: (view: LibraryView) => void
  query: string
  onQuery: (query: string) => void
  filterCount: number
  onOpenFilters: () => void
  /** Null when the list keeps an order of its own, as a bundle does. */
  sort: SortChoice | null
}

/**
 * The one quiet row above the covers: which lessons, search, filter, sort. Both views have every place in it,
 * filled or kept empty, so switching between Yours and Community moves nothing.
 */
export function LibraryToolbar({ view, onView, query, onQuery, filterCount, onOpenFilters, sort }: LibraryToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const sortLabel = sort?.options.find(option => option.id === sort.value)?.label ?? ''

  return (
    <div className="sx-library-bar">
      <CapsuleControl choices={VIEWS} value={view} onChange={onView} ariaLabel="Lessons to Show" className="sx-library-views" testId="library-tab-switch" />
      <div className="sx-library-tools">
          <div className="sx-library-search">
            <Search size={17} strokeWidth={2} aria-hidden="true" />
            <TextInput
              ref={inputRef}
              type="search"
              value={query}
              placeholder="Search Lessons"
              aria-label="Search Lessons"
              data-testid="library-search-input"
              onChange={event => onQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Escape') onQuery('')
              }}
            />
            {query && (
              <button
                type="button"
                className="sx-library-search-clear"
                aria-label="Clear Search"
                data-testid="library-search-clear"
                onClick={() => {
                  onQuery('')
                  inputRef.current?.focus()
                }}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            className="sx-filter-trigger sx-library-filter"
            aria-label={filterCount > 0 ? `Filter, ${filterCount} on` : 'Filter'}
            aria-haspopup="dialog"
            data-on={filterCount > 0 || undefined}
            data-testid="library-filter-open"
            onClick={onOpenFilters}
          >
            <ListFilter size={17} strokeWidth={2} aria-hidden="true" />
            <span>Filter</span>
            {filterCount > 0 && <span className="sx-library-filter-count" aria-hidden="true">{filterCount}</span>}
          </button>
          {sort ? (
            <FilterMenu
              className="sx-library-sort"
              icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
              triggerLabel={sortLabel}
              triggerAriaLabel={`Sort: ${sortLabel}`}
              ariaLabel="Sort Lessons"
              triggerTestId="library-sort"
              groups={[{
                label: 'Sort',
                value: sort.value,
                options: sort.options.map(option => ({ value: option.id, label: option.label })),
                onSelect: sort.onPick,
                itemTestIdPrefix: 'library-sort',
              }]}
            />
          ) : (
            <span className="sx-library-sort-space" aria-hidden="true" />
          )}
        </div>
    </div>
  )
}
