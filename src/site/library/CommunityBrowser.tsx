import { useMemo, useRef, useState } from 'react'
import { ArrowUpDown, Search, UserRound, X } from 'lucide-react'
import { useSiteCourses, type SiteCourse } from '../courses'
import { logDebug, logInfo, logWarn } from '../core/log'
import { TextInput } from '../ui/action'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { StateBlock } from '../ui/state'
import {
  arrangeCommunity,
  COMMUNITY_ORDERS,
  readCommunityLessons,
  readCommunityOrder,
  saveCommunityOrder,
  type CommunityChoice,
  type CommunityOrder,
} from './community'
import { CommunityView } from './CommunityView'
import { truncateSearchQuote } from './libraryModel'
import { useOffline } from './useOffline'

const EVERYONE = 'everyone'

/**
 * Every lesson and bundle anyone can add: search as you type, a row of subject chips, who made it, and an
 * order. The same browser sits in Settings and in its own full window (DECISIONS N89).
 */
export function CommunityBrowser({
  onNavigate,
  onNotice,
  samples,
}: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samples?: boolean
}) {
  const { courses } = useSiteCourses({ samples })
  const isOffline = useOffline()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [choice, setChoice] = useState<CommunityChoice>({ subject: null, maker: null })
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)

  // The lessons come with Syntax today, so they never load slowly; reading them can still fail.
  const [attempt, setAttempt] = useState(0)
  const read = useMemo(() => {
    try {
      return { lessons: readCommunityLessons(), failed: false }
    } catch (error) {
      logWarn('community', 'community.read_failed', 'Community could not be read.', { error: String(error), attempt })
      return { lessons: [], failed: true }
    }
  }, [attempt])
  const lessons = read.lessons
  const siteById = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(siteById.keys()), [siteById])
  const choose = (patch: Partial<CommunityChoice>) => {
    logDebug('community', 'community.filter_changed', 'Changed the Community filters.', { ...patch })
    setChoice(current => ({ ...current, ...patch }))
  }
  const arranged = useMemo(
    () => arrangeCommunity({ lessons, inLibrary, choice, query, order, onChoose: choose }),
    [lessons, inLibrary, choice, query, order],
  )
  const [subjects, makers] = arranged.groups
  const narrowed = query.trim() !== '' || arranged.filterCount > 0
  const nothing = arranged.shown.length === 0 && arranged.bundles.length === 0
  const found = arranged.shown.length + arranged.bundles.length

  const openLesson = (course: SiteCourse, stepId?: string) => {
    logInfo('course', 'course.opened', `Opened "${course.name}" from Community.`, { courseId: course.id, source: 'community' })
    const path = `/course/${encodeURIComponent(course.id)}`
    onNavigate(stepId ? `${path}/lesson/${encodeURIComponent(stepId)}` : path)
  }
  const showEverything = () => {
    setChoice({ subject: null, maker: null })
    setQuery('')
  }
  const orderLabel = COMMUNITY_ORDERS.find(option => option.id === order)?.label ?? ''
  const makerLabel = choice.maker ?? 'Anyone'

  return (
    <div className="sx-community" data-testid="community-browser">
      {/* With nothing to look through, there is nothing to search or narrow either. */}
      {lessons.length > 0 && (
        <>
          <div className="sx-community-bar">
            <div className="sx-library-search sx-community-search">
              <Search size={17} strokeWidth={2} aria-hidden="true" />
              <TextInput
                ref={inputRef}
                type="search"
                value={query}
                placeholder="Search Community"
                aria-label="Search Community"
                data-testid="community-search"
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Escape') setQuery('')
                }}
              />
              {query && (
                <button
                  type="button"
                  className="sx-library-search-clear"
                  aria-label="Clear Search"
                  data-testid="community-search-clear"
                  onClick={() => {
                    setQuery('')
                    inputRef.current?.focus()
                  }}
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
            <FilterMenu
              className="sx-community-menu"
              icon={<UserRound size={16} strokeWidth={2} aria-hidden="true" />}
              triggerLabel={makerLabel}
              triggerAriaLabel={`Made By: ${makerLabel}`}
              filtered={choice.maker !== null}
              ariaLabel="Made By"
              triggerTestId="community-maker"
              groups={[{
                label: 'Made By',
                value: choice.maker ?? EVERYONE,
                options: [{ value: EVERYONE, label: 'Anyone' }, ...makers.items.map(item => ({ value: item.key, label: item.label }))],
                onSelect: (next: string) => choose({ maker: next === EVERYONE ? null : next }),
                itemTestIdPrefix: 'community-maker',
              }]}
            />
            <FilterMenu
              className="sx-community-menu"
              icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
              triggerLabel={orderLabel}
              triggerAriaLabel={`Sort: ${orderLabel}`}
              ariaLabel="Sort Community"
              triggerTestId="community-sort"
              align="end"
              groups={[{
                label: 'Sort',
                value: order,
                options: COMMUNITY_ORDERS.map(option => ({ value: option.id, label: option.label })),
                onSelect: (next: CommunityOrder) => {
                  setOrder(next)
                  saveCommunityOrder(next)
                },
                itemTestIdPrefix: 'community-sort',
              }]}
            />
          </div>

          <div className="sx-community-chips" role="group" aria-label="Subject" data-testid="community-subjects">
            {subjects.items.map(item => {
              const on = item.key === 'all' ? choice.subject === null : item.key === choice.subject
              return (
                <button
                  key={item.key}
                  type="button"
                  className="sx-community-chip"
                  aria-pressed={on}
                  data-testid={`community-subject-${item.key}`}
                  onClick={() => (item.key === 'all' ? choose({ subject: null }) : subjects.onPick(item.key))}
                >
                  {item.label}
                  <span className="sx-community-chip-count">{item.count}</span>
                </button>
              )
            })}
          </div>
        </>
      )}

      <p className="sx-library-heard" role="status">
        {narrowed ? `${found} ${found === 1 ? 'Result' : 'Results'}` : ''}
      </p>

      {read.failed ? (
        <StateBlock
          art="failed"
          title="Community Could Not Be Shown"
          description="Your own lessons are safe. Try again, and if it still fails, reload the page."
          primaryAction={{ label: 'Try Again', onClick: () => setAttempt(n => n + 1), variant: 'outline', testId: 'community-try-again' }}
          role="alert"
          testId="community-failed"
        />
      ) : lessons.length === 0 ? (
        <StateBlock
          art="empty"
          title="Nothing on Community Yet"
          description="Lessons people share will appear here. You can still make your own with Create."
          testId="community-empty"
        />
      ) : nothing ? (
        <StateBlock
          art="search"
          title={truncateSearchQuote(query) ? `Nothing Matches "${truncateSearchQuote(query)}"` : 'Nothing Matches These Filters'}
          description="Try fewer words, or show everything again."
          primaryAction={{ label: 'Show Everything', onClick: showEverything, variant: 'outline', testId: 'community-clear' }}
          testId="community-nothing"
        />
      ) : (
        <CommunityView
          arranged={arranged}
          lessons={lessons}
          siteById={siteById}
          isOffline={isOffline}
          onStart={openLesson}
          onSeeBundle={bundle => onNavigate(`/library?bundle=${encodeURIComponent(bundle.id)}`)}
          onNotice={onNotice}
        />
      )}
    </div>
  )
}
