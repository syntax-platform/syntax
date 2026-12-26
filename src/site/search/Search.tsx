import { useEscape } from '../core/escape'
import { memo, startTransition, useCallback, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Blocks, House, Library, Palette, Plus, Settings, UserRound, UsersRound, X, Zap, type LucideIcon } from 'lucide-react'
import { readCommunityCourses } from '../community/community'
import { logInfo, logWarn } from '../core/log'
import { whenIdle } from '../core/whenIdle'
import { getNextLessonForCourse, useSiteCourses } from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { LessonPicture } from '../pixelCards/LessonTile'
import { hideAtEnd, showAtEnd, useAtEnd } from '../shell/barEnd'
import { moving } from '../shell/travel'
import { PHONE } from '../ui/sheet/pileMotion'
import { quietFocus } from '../ui/quietFocus'
import { useKeyboardRoom } from '../ui/useKeyboardRoom'
import { atHand, find, type Find, type FindGroup } from './find'
import type { Doing } from './useDoings'
import './search.css'

const PLACES: ReadonlyArray<{ id: string; title: string; path: string; also: string; icon: LucideIcon }> = [
  { id: 'home', title: 'Home', path: '/', also: 'start', icon: House },
  { id: 'library', title: 'Library', path: '/library', also: 'my courses lessons', icon: Library },
  { id: 'community', title: 'Community', path: '/community', also: 'browse discover find more courses bundles makers', icon: UsersRound },
  { id: 'create', title: 'Create', path: '/create', also: 'make build ai chatgpt claude connect', icon: Palette },
  { id: 'profile', title: 'Profile', path: '/profile', also: 'progress statistics accolades streak account name picture', icon: UserRound },
  { id: 'settings', title: 'Settings', path: '/settings', also: 'preferences options sound colours', icon: Settings },
  { id: 'courses', title: 'Your Courses', path: '/settings/courses', also: 'manage turn off remove tools extensions', icon: Blocks },
  { id: 'add', title: 'Add a Course', path: '/add', also: 'course file link install import upload', icon: Plus },
]
const ICONS = new Map(PLACES.map(place => [place.id, place.icon]))

/** Everything on Community that came with Syntax. Only words are read here, so nothing is asked of the server. */
function onCommunity() {
  try {
    return readCommunityCourses().map(item => item.site)
  } catch (error) {
    logWarn('search', 'search.community_unreadable', 'Community could not be read to search it.', { error: String(error) })
    return []
  }
}

/** How long its ground takes to come out and go back. */
const OPENS_MS = 380

/** The newest while it is looked at. Out of sight it follows in a quiet moment, so no press elsewhere waits for it. */
function useFollows<T>(newest: T, seen: boolean): T {
  const [held, hold] = useState(newest)
  if (seen && held !== newest) hold(newest)
  useEffect(() => (held === newest ? undefined : whenIdle(() => startTransition(() => hold(newest)))), [held, newest])
  return seen ? newest : held
}

export interface SearchProps {
  path: string
  doings: readonly Doing[]
  onNavigate: (path: string) => void
}

/**
 * Search, on the ground at the end of the bar: pressed, that ground grows until the field and what it finds stand on it,
 * and closed it goes back the way it came. Before anything is typed it offers what is most often wanted next, which stands
 * ready behind the bar, so a press only has to move it.
 */
export function Search({ path, doings, onNavigate }: SearchProps) {
  const { courses, available: official, state } = useSiteCourses()
  const open = useAtEnd('search')
  const [made, setMade] = useState(false)
  if (open && !made) setMade(true)
  useEffect(() => (import.meta.env.MODE === 'test' ? undefined : whenIdle(() => startTransition(() => setMade(true)))), [])
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()

  const others = useMemo(
    () => [...PLACES.map(place => ({ kind: 'place' as const, ...place })), ...doings.map(doing => ({ kind: 'do' as const, id: doing.id, title: doing.title, also: doing.also }))],
    [doings],
  )
  const available = useMemo(() => {
    const known = new Set(official.map(course => course.id))
    return [...official, ...onCommunity().filter(course => !known.has(course.id))]
  }, [official])
  const world = useFollows(useMemo(() => ({ courses, available, others, path }), [courses, available, others, path]), open)
  const words = useDeferredValue(query)
  const groups = useMemo<Array<Omit<FindGroup, 'id'> & { id: string }>>(() => {
    if (!made) return []
    const { courses, available, others, path } = world
    if (words.trim()) return find(words, { courses, available, others })
    const { goOn, recent } = atHand(courses, getNextLessonForCourse)
    return [
      { id: 'go-on', title: 'Continue', finds: goOn ? [goOn] : [] },
      { id: 'recent', title: 'Your Courses', finds: recent },
      { id: 'go', title: 'Places', finds: others.filter(other => other.kind === 'place' && other.path !== path).slice(0, 5) },
    ].filter(group => group.finds.length > 0)
  }, [made, words, world])
  const finds = groups.flatMap(group => group.finds)
  const at = Math.min(active, finds.length - 1)
  const optionId = (index: number) => `${id}-${index}`

  const show = () => {
    // A phone only brings its keyboard up for a field that is focused while the press is still going on.
    flushSync(() => {
      setQuery('')
      setActive(0)
      showAtEnd('search')
    })
    input.current?.focus({ preventScroll: true })
  }
  const close = (keepFocus = false) => {
    if (!open) return
    hideAtEnd('search')
    if (!keepFocus) quietFocus(trigger.current)
  }
  useEscape(open, () => close())
  const latest = useRef({ open, show, close, choose, groups, onKeyDown })
  const chooseNow = useCallback((item: Find) => latest.current.choose(item), [])
  const keyed = useCallback((event: KeyboardEvent) => latest.current.onKeyDown(event), [])
  const typed = useCallback((words: string) => {
    setQuery(words)
    setActive(0)
  }, [])
  latest.current = { open, show, close, choose, groups, onKeyDown }

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k'
      if (!command || event.defaultPrevented) return
      event.preventDefault()
      const { open, show, close } = latest.current
      if (open) close()
      else show()
    }
    const onPointerDown = (event: PointerEvent) => {
      const { open, close } = latest.current
      if (open && !root.current?.parentElement?.contains(event.target as Node)) close(true)
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [])

  // How wide the ground is before it grows, which the style sheet starts from and goes back to. Known before the press:
  // set during one, it began a movement of its own, and the glass set off a picture after the ground.
  useEffect(() => {
    const tools = root.current?.parentElement
    if (!tools || typeof ResizeObserver === 'undefined') return
    const sizes = new ResizeObserver(() => root.current?.style.setProperty('--from-wide', `${tools.offsetWidth}px`))
    sizes.observe(tools)
    return () => sizes.disconnect()
  }, [])

  // The ground is as tall as what stands on it, which is known before the press too. On a phone it fills the window.
  const measured = useRef<unknown>(null)
  const measure = useCallback(() => {
    measured.current = latest.current.groups
    const found = list.current?.firstElementChild as HTMLElement | null | undefined
    if (!found || !root.current || window.matchMedia?.(PHONE).matches) return
    const tall = `${found.offsetHeight}px`
    if (root.current.style.getPropertyValue('--results') !== tall) root.current.style.setProperty('--results', tall)
  }, [])
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const sizes = new ResizeObserver(measure)
    sizes.observe(list.current!.firstElementChild!)
    return () => sizes.disconnect()
  }, [measure])

  useKeyboardRoom(root)
  const was = useRef(open)
  useLayoutEffect(() => {
    const turned = was.current !== open
    was.current = open
    // On a phone it fills the window whatever it holds, and asking how tall that is first would answer the press later.
    const fills = window.matchMedia?.(PHONE).matches ?? false
    if (turned && fills) moving(OPENS_MS)
    // Known before it moves, or it sets off again and leaves the glass behind.
    if (open && measured.current !== groups) measure()
    if (turned && !fills) moving(OPENS_MS)
  }, [open, groups, measure])
  useLayoutEffect(() => {
    if (!open || !list.current) return
    if (at <= 0) list.current.scrollTop = 0
    else list.current.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [open, at])

  function choose(item: Find) {
    logInfo('search', 'search.result_selected', `Chose "${item.title}" in Search.`, { kind: item.kind, id: item.id, query: query.trim() })
    close(item.kind !== 'do')
    if (item.kind === 'do') doings.find(doing => doing.id === item.id)?.run()
    else onNavigate(item.path)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' && finds.length) setActive((at + 1) % finds.length)
    else if (event.key === 'ArrowUp' && finds.length) setActive((at - 1 + finds.length) % finds.length)
    else if (event.key === 'Enter' && finds[at]) choose(finds[at])
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  // On a phone it fills the window, and like every pop-up there a swipe down closes it.
  const pulledFrom = useRef<number | null>(null)

  let index = -1
  return (
    <div ref={root} className="sx-find" data-open={open || undefined} data-testid="search">
      <div className="sx-find-ground" aria-hidden="true"><i className="sx-find-ear" /></div>
      <div className="sx-find-window" onTransitionEnd={event => {
        // What it found stays on it until its ground is back in the bar.
        if (open || event.target !== event.currentTarget) return
        setQuery('')
        setActive(0)
      }}>
        <div className="sx-find-inside">
          {/* A form of its own, or a browser looks through every page kept out of sight for the field after this one, and lays them out. */}
          <form className="sx-find-row" role="search" onSubmit={event => event.preventDefault()}>
            <Field input={input} open={open} listId={`${id}-list`} activeId={open && at >= 0 ? optionId(at) : undefined} query={query} onQuery={typed} onKeyDown={keyed} />
          </form>
          <div
            ref={list}
            id={`${id}-list`}
            className="sx-find-list"
            role="listbox"
            aria-label="Found"
            data-testid="search-results"
            onTouchStart={event => { pulledFrom.current = event.currentTarget.scrollTop <= 0 ? event.touches[0]!.clientY : null }}
            onTouchEnd={event => { if (pulledFrom.current !== null && event.changedTouches[0]!.clientY - pulledFrom.current > 80) close() }}
          >
            <div className="sx-find-found">
            {state === 'coming' && <p className="sx-find-note" role="status">Your courses are still loading. This is what is here so far.</p>}
            {groups.map(group => (
              <div key={group.id} role="group" aria-label={group.title} data-testid={`search-${group.id}`}>
                <h2 className="sx-find-title" aria-hidden="true">{group.title}</h2>
                {group.finds.map(item => {
                  index += 1
                  const own = index
                  return (
                    <Row key={item.id} id={optionId(own)} index={own} item={item} active={own === at} onPoint={setActive} onChoose={chooseNow} />
                  )
                })}
              </div>
            ))}
            {made && finds.length === 0 && state !== 'coming' && (
              <div className="sx-find-none" data-testid="search-nothing">
                <p role="status">Nothing in Syntax matches <strong>{words.trim()}</strong>.</p>
                <button type="button" onClick={() => choose({ kind: 'place', id: 'community', title: 'Community', path: '/community' })}>Look on Community</button>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
      <button
        ref={trigger}
        type="button"
        className="sx-icon-btn sx-find-open"
        data-line=""
        aria-label={open ? 'Close Search' : 'Search'}
        aria-expanded={open}
        title={open ? undefined : `Search (${/mac|iphone|ipad/i.test(navigator.userAgent) ? '⌘' : 'Ctrl'} K)`}
        data-testid="search-open"
        onClick={() => (open ? close() : show())}
      >
        <Glass />
        <X className="sx-find-shut" size={20} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Apart from the rest: React writes a field's name and kind again whenever it is drawn again, and each new page did that. */
const Field = memo(function Field({ input, open, listId, activeId, query, onQuery, onKeyDown }: {
  input: RefObject<HTMLInputElement | null>
  open: boolean
  listId: string
  activeId: string | undefined
  query: string
  onQuery: (words: string) => void
  onKeyDown: (event: KeyboardEvent) => void
}) {
  return (
    <input
      ref={input}
      type="search"
      className="sx-find-field"
      role="combobox"
      aria-label="Search"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={activeId}
      aria-autocomplete="list"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="go"
      placeholder="Search"
      data-testid="search-field"
      value={query}
      onChange={event => onQuery(event.target.value)}
      onKeyDown={onKeyDown}
    />
  )
})

const Row = memo(function Row({ id, index, item, active, onPoint, onChoose }: { id: string; index: number; item: Find; active: boolean; onPoint: (index: number) => void; onChoose: (item: Find) => void }) {
  const Icon = item.kind === 'place' ? (ICONS.get(item.id) ?? Zap) : Zap
  return (
    <button
      type="button"
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      className="sx-find-item"
      data-kind={item.kind}
      data-testid="search-result"
      onPointerMove={active ? undefined : () => onPoint(index)}
      onMouseDown={event => event.preventDefault()}
      onClick={() => onChoose(item)}
    >
      {'course' in item ? (
        <span className="sx-find-picture"><LessonPicture lesson={siteCourseToLibraryCourse(item.course)} /></span>
      ) : (
        <span className="sx-find-icon"><Icon size={19} strokeWidth={2.2} aria-hidden="true" /></span>
      )}
      <span className="sx-find-words">
        <span>{item.title}</span>
        {'line' in item && <span>{item.line}</span>}
      </span>
      {'added' in item && !item.added && item.kind === 'lesson' && <span className="sx-find-mark">Not Added</span>}
    </button>
  )
})

/** The glass, as wide as the menu's lines beside it and as heavy, and its middle is the middle of its button. */
function Glass() {
  return (
    <svg className="sx-find-glass" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true" focusable="false">
      <circle cx="10.4" cy="10.4" r="6.8" />
      <path d="m15.3 15.3 5.1 5.1" strokeLinecap="round" />
    </svg>
  )
}
