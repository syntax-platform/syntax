import { useEffect, useRef, useState } from 'react'
import { ChevronDown, CircleCheck, Plus } from 'lucide-react'
import { MenuItem, MenuPanel } from '../ui/menu'
import { SearchBox } from '../ui/searchBox'
import { FilterMenu, type FilterMenuGroup } from '../ui/menu/FilterMenu'
import type { ChoiceGroup } from './choices'

const ANY = 'any'
const EVERYTHING: Record<string, string> = { progress: 'Any Progress', level: 'Any Level' }

export interface LibraryToolsProps {
  query: string
  onQuery: (query: string) => void
  onSearchKey: (key: 'enter' | 'down') => void
  /** How far along, level, where it came from and bundles, whichever of them there are. */
  narrowings: readonly ChoiceGroup[]
  onClear: () => void
  sort: { value: string; options: ReadonlyArray<{ id: string; label: string }>; onPick: (id: string) => void }
  /** Not given when there is nothing to select. */
  onSelect?: () => void
  onNavigate: (path: string) => void
}

/** A key that writes something, pressed while nothing else is taking what is typed. */
function startsSearch(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return false
  if (event.key.length !== 1 || event.key === ' ' || event.key === '/') return false
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return false
  return !document.querySelector('[role="dialog"], [role="menu"]')
}

/** How many types stand beside the open course before the others wait under More. */
const IN_SIGHT = 3

/**
 * The types of course you have, in sight over the list: one press shows only that one, and another shows them all again.
 * They keep to one line. A finger moves it along; a mouse finds the last ones under More, which wears the name of the one chosen.
 */
export function LibraryTypes({ types, active, oneLine, onPick }: { types: readonly string[]; active: string | null; oneLine: boolean; onPick: (type: string | null) => void }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (types.length === 0) return null
  const shown = oneLine && types.length > IN_SIGHT + 1 ? types.slice(0, IN_SIGHT) : types
  const under = types.slice(shown.length)
  const inside = under.find(type => type === active)
  return (
    <div className="sx-library-types" role="group" aria-label="Type of Course">
      {[null, ...shown].map(type => (
        <button key={type ?? ANY} type="button" className="sx-library-type" aria-pressed={type === active} data-testid={`library-type-${(type ?? 'all').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} onClick={() => onPick(type === active ? null : type)}>
          {type ?? 'All'}
        </button>
      ))}
      {under.length > 0 && (
        <div className="sx-library-type-more">
          <button ref={button} type="button" className="sx-library-type" aria-haspopup="menu" aria-expanded={open} aria-pressed={Boolean(inside)} data-testid="library-type-more" onClick={() => setOpen(!open)}>
            {inside ?? 'More'}
            <ChevronDown strokeWidth={2.4} aria-hidden="true" />
          </button>
          <MenuPanel open={open} onClose={() => setOpen(false)} anchorRef={button} align="end" ariaLabel="More Types" title="Type" testId="library-type-panel">
            {under.map(type => <MenuItem key={type} ticked={type === active} onSelect={() => { setOpen(false); onPick(type === active ? null : type) }}>{type}</MenuItem>)}
          </MenuPanel>
        </div>
      )}
    </div>
  )
}

/** Search, Filter and Add over the top of the list: quiet until they are wanted (library.css). */
export function LibraryTools({ query, onQuery, onSearchKey, narrowings, onClear, sort, onSelect, onNavigate }: LibraryToolsProps) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Focused as the key goes down, the field gets the letter itself.
    const onKeyDown = (event: KeyboardEvent) => {
      if (startsSearch(event)) root.current?.querySelector('input')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const chosen = narrowings.flatMap(group => group.items.find(item => item.key === group.active)?.label ?? [])
  const groups: FilterMenuGroup<string>[] = [
    ...narrowings.map(group => ({
      label: group.heading,
      value: group.active ?? ANY,
      options: [{ value: ANY, label: EVERYTHING[group.key] ?? 'Any' }, ...group.items.map(item => ({ value: item.key, label: item.label, count: item.count }))],
      onSelect: (next: string) => {
        // Picking what is picked lets go of it, so Any lets go of whatever is.
        if (next !== ANY) group.onPick(next)
        else if (group.active) group.onPick(group.active)
      },
      itemTestIdPrefix: `library-${group.key}`,
    })),
    { label: 'Sort', value: sort.value, options: sort.options.map(option => ({ value: option.id, label: option.label })), onSelect: sort.onPick, itemTestIdPrefix: 'library-sort' },
  ]
  return (
    <div ref={root} className="sx-library-tools" role="group" aria-label="Find in Your Library" data-in-use={query.trim() !== '' || chosen.length > 0 || undefined}>
      <div
        className="sx-library-search"
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== 'ArrowDown') return
          event.preventDefault()
          onSearchKey(event.key === 'Enter' ? 'enter' : 'down')
        }}
      >
        <SearchBox value={query} onChange={onQuery} label="Search" testId="library-search" />
      </div>
      <FilterMenu
        className="sx-library-filter"
        triggerLabel={chosen.length > 0 ? chosen.join(', ') : 'Filter'}
        triggerAriaLabel={chosen.length > 0 ? `Filter: ${chosen.join(', ')}` : 'Filter and Sort'}
        filtered={chosen.length > 0}
        onClear={onClear}
        clearLabel="Show Everything"
        clearTestId="library-filter-clear"
        ariaLabel="Filter and Sort"
        triggerTestId="library-filter"
        groups={groups}
      />
      {onSelect && (
        <button type="button" className="sx-library-add" aria-label="Select Courses" data-testid="library-select" onClick={onSelect}>
          <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <button type="button" className="sx-library-add" aria-label="Add a Course" data-testid="library-add" onClick={() => onNavigate('/add')}>
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
