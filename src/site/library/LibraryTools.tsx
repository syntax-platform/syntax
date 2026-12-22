import { useEffect, useRef, type RefObject } from 'react'
import { SearchBox } from '../ui/searchBox'
import { FilterMenu, type FilterMenuGroup } from '../ui/menu/FilterMenu'
import { Part } from '../slots/Part'
import type { ChoiceGroup } from './choices'

const ANY = 'any'
const EVERYTHING: Record<string, string> = { progress: 'Any Progress', subject: 'All Subjects' }

export interface LibraryToolsProps {
  query: string
  onQuery: (query: string) => void
  onSearchKey: (key: 'enter' | 'down') => void
  /** How far along, subject, where it came from and bundles, whichever of them there are. */
  narrowings: readonly ChoiceGroup[]
  onClear: () => void
  sort: { value: string; options: ReadonlyArray<{ id: string; label: string }>; onPick: (id: string) => void }
  onNavigate: (path: string) => void
  /** The Library is on screen, so typing anywhere on it starts a search. */
  listening: boolean
}

/** A key that writes something, pressed while nothing else is taking what is typed. */
function startsSearch(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return false
  if (event.key.length !== 1 || event.key === ' ' || event.key === '/') return false
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return false
  return !document.querySelector('[role="dialog"], [role="menu"]')
}

/** On a phone the tools stand at the bottom edge, which an on-screen keyboard covers; they stand on the keyboard instead. */
function useRisesWithKeyboard(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const shown = window.visualViewport
    const el = root.current
    if (!shown || !el) return
    const place = () => {
      const covered = el.contains(document.activeElement) ? Math.max(0, window.innerHeight - shown.height - shown.offsetTop) : 0
      const open = covered > 80 && shown.scale < 1.05
      el.toggleAttribute('data-keyboard', open)
      el.style.setProperty('--keyboard', open ? `${Math.round(covered)}px` : '0px')
    }
    shown.addEventListener('resize', place)
    shown.addEventListener('scroll', place)
    el.addEventListener('focusout', place)
    return () => {
      shown.removeEventListener('resize', place)
      shown.removeEventListener('scroll', place)
      el.removeEventListener('focusout', place)
    }
  }, [root])
}

/** Search, Filter and Browse over the top of the list: quiet until they are wanted (library.css). */
export function LibraryTools({ query, onQuery, onSearchKey, narrowings, onClear, sort, onNavigate, listening }: LibraryToolsProps) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!listening) return
    // Focused as the key goes down, the field gets the letter itself.
    const onKeyDown = (event: KeyboardEvent) => {
      if (startsSearch(event)) root.current?.querySelector('input')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [listening])

  useRisesWithKeyboard(root)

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
      <Part id="library.add-button@1" model={{ onNavigate }}>
        <button type="button" className="sx-library-browse" data-testid="library-browse-all" onClick={() => onNavigate('/settings/community')}>Browse</button>
      </Part>
    </div>
  )
}
