import { useEffect, useRef, type AnimationEvent } from 'react'
import {
  ArrowLeft,
  Download,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Puzzle,
  Settings,
  SunMoon,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { logWarn } from '../core/log'
import { CourseCover } from '../components/CourseCover'
import { truncateSearchQuote, type LibraryCourse } from '../library/libraryModel'
import { Slot } from '../slots/Part'
import { LoadingBlock } from '../ui/loading'
import { StateBlock } from '../ui/state'
import {
  formatSearchResultCount,
  type SearchCatalogStatus,
  type SearchGroupId,
  lessonMarkLine,
  type SearchLessonItem,
  type SearchLessonStatus,
  type SearchRecentEntry,
  type SearchResultGroup,
  type SearchResultRow,
  type SearchSettingIcon,
} from './searchModel'

export type SearchNavigableItem =
  | { kind: 'course-lesson'; lesson: SearchLessonItem }
  | { kind: 'recent'; entry: SearchRecentEntry }
  | { kind: 'row'; row: SearchResultRow }
  | { kind: 'nothing-found-add' }

export interface SearchPanelProps {
  panelId: string
  panelState?: 'open' | 'closed'
  panelNodeRef?: (node: HTMLDivElement | null) => void
  onPanelAnimationEnd?: (event: AnimationEvent<HTMLElement>) => void
  query: string
  courseLessons?: readonly SearchLessonItem[]
  courseLessonsLabel?: string
  recent: readonly SearchRecentEntry[]
  /** Heading over the rows shown before typing: "Recent", or "Your Courses" for a first search. */
  recentLabel?: string
  groups: readonly SearchResultGroup[]
  totalMatches: number
  expandedGroupId: SearchGroupId | null
  activeIndex: number
  isOffline: boolean
  catalogStatus: SearchCatalogStatus
  soundOn: boolean
  onHoverIndex: (index: number) => void
  onSelectItem: (item: SearchNavigableItem) => void
  onExitExpandedGroup: () => void
  onClose: () => void
}

function makeThumbCourse(entry: SearchRecentEntry): LibraryCourse {
  return {
    id: entry.id,
    name: entry.title,
    subject: null,
    author: 'Syntax',
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    lastOpenedAt: null,
    addedAt: 0,
    finishedAt: null,
    hue: entry.hue,
    art: entry.art,
  }
}

function LessonStatusMark({ status }: { status: SearchLessonStatus }) {
  if (status === 'finished') {
    return (
      <span className="sx-search-lesson-mark is-finished" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="8.5" fill="currentColor" />
          <path
            d="m6.4 10.3 2.4 2.4 4.9-5.1"
            stroke="var(--sx-bg)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }

  if (status === 'in-progress') {
    return (
      <span className="sx-search-lesson-mark is-in-progress" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 2a8 8 0 0 0 0 16Z" fill="currentColor" />
        </svg>
      </span>
    )
  }

  if (status === 'next') {
    return (
      <span className="sx-search-lesson-mark is-next" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      </span>
    )
  }

  if (status === 'locked') {
    return (
      <span className="sx-search-lesson-mark is-locked" aria-hidden="true">
        <Lock size={14} strokeWidth={2.2} />
      </span>
    )
  }

  return (
    <span className="sx-search-lesson-mark is-not-started" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </span>
  )
}

export function SettingRowIcon({
  icon,
  action,
  soundOn,
}: {
  icon: SearchSettingIcon
  action: string
  soundOn: boolean
}) {
  switch (icon) {
    case 'sound':
      return soundOn ? (
        <VolumeX size={16} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
      )
    case 'theme':
      return <SunMoon size={16} strokeWidth={2} aria-hidden="true" />
    case 'extensions':
      return <Puzzle size={16} strokeWidth={2} aria-hidden="true" />
    case 'add':
      return <Plus size={16} strokeWidth={2} aria-hidden="true" />
    case 'account':
      return action === 'sign-out' ? (
        <LogOut size={16} strokeWidth={2} aria-hidden="true" />
      ) : (
        <LogIn size={16} strokeWidth={2} aria-hidden="true" />
      )
    case 'backup':
      return <Download size={16} strokeWidth={2} aria-hidden="true" />
    case 'settings':
    default:
      return <Settings size={16} strokeWidth={2} aria-hidden="true" />
  }
}

export function buildNavigableItems(
  query: string,
  recent: readonly SearchRecentEntry[],
  groups: readonly SearchResultGroup[],
  expandedGroupId: SearchGroupId | null,
  totalMatches: number,
  isLoadingCatalog: boolean,
  courseLessons: readonly SearchLessonItem[] = [],
): SearchNavigableItem[] {
  const trimmed = query.trim()
  if (!trimmed) {
    return [
      ...courseLessons.map(lesson => ({ kind: 'course-lesson' as const, lesson })),
      ...recent.map(entry => ({ kind: 'recent' as const, entry })),
    ]
  }

  if (expandedGroupId) {
    const group = groups.find(g => g.id === expandedGroupId)
    if (group) {
      return group.allRows.map(row => ({ kind: 'row', row }))
    }
  }

  if (totalMatches === 0 && !isLoadingCatalog) {
    return [{ kind: 'nothing-found-add' }]
  }

  const out: SearchNavigableItem[] = []
  for (const group of groups) {
    for (const row of group.rows) {
      out.push({ kind: 'row', row })
    }
  }
  return out
}

export function getOptionElementId(panelId: string, index: number): string {
  return `${panelId}-opt-${index}`
}

export function SearchPanel({
  panelId,
  panelState = 'open',
  panelNodeRef,
  onPanelAnimationEnd,
  query,
  courseLessons = [],
  courseLessonsLabel = 'In this course',
  recent,
  recentLabel = 'Recent',
  groups,
  totalMatches,
  expandedGroupId,
  activeIndex,
  isOffline,
  catalogStatus,
  soundOn,
  onHoverIndex,
  onSelectItem,
  onExitExpandedGroup,
  onClose,
}: SearchPanelProps) {
  const trimmed = query.trim()
  const listRef = useRef<HTMLDivElement | null>(null)
  const loggedCatalogFailRef = useRef(false)

  const isLoadingCatalog = !isOffline && catalogStatus === 'loading'
  const expandedGroup = expandedGroupId
    ? groups.find(g => g.id === expandedGroupId) ?? null
    : null

  useEffect(() => {
    if (trimmed && !isOffline && catalogStatus === 'failed' && !loggedCatalogFailRef.current) {
      loggedCatalogFailRef.current = true
      logWarn(
        'search',
        'search.catalog_failed',
        'Could not load courses to add; showing items on this device only.',
      )
    }
  }, [trimmed, isOffline, catalogStatus])

  // Keep active keyboard row scrolled into view inside the panel
  useEffect(() => {
    if (activeIndex < 0) return
    const activeEl = document.getElementById(getOptionElementId(panelId, activeIndex))
    if (activeEl && listRef.current?.contains(activeEl)) {
      activeEl.scrollIntoView?.({ block: 'nearest' })
    }
  }, [activeIndex, panelId])

  const hasNothingFound = Boolean(trimmed) && totalMatches === 0 && !isLoadingCatalog && !expandedGroup
  const quoted = truncateSearchQuote(trimmed, 24)

  const announcement = !trimmed
    ? ''
    : hasNothingFound
      ? `Nothing matches ${trimmed}`
      : formatSearchResultCount(totalMatches)

  let runningIndex = 0

  function renderResultRow(row: SearchResultRow) {
    const idx = runningIndex
    runningIndex += 1
    const isActive = idx === activeIndex
    const optionId = getOptionElementId(panelId, idx)

    if (row.kind === 'see-all') {
      return (
        <button
          key={row.id}
          id={optionId}
          type="button"
          role="option"
          aria-selected={isActive}
          data-active={isActive || undefined}
          data-testid={`search-see-all-${row.groupId}`}
          className="sx-search-item sx-search-see-all"
          onMouseEnter={() => onHoverIndex(idx)}
          onMouseDown={event => event.preventDefault()}
          onClick={() => onSelectItem({ kind: 'row', row })}
        >
          <span className="sx-search-see-all-label">{row.title}</span>
        </button>
      )
    }

    if (row.kind === 'your-course' || row.kind === 'more-to-add') {
      return (
        <button
          key={row.id}
          id={optionId}
          type="button"
          role="option"
          aria-selected={isActive}
          aria-label={`${row.title}, ${row.meta}`}
          data-active={isActive || undefined}
          data-testid="search-result-row"
          data-result-kind={row.kind}
          className="sx-search-item"
          onMouseEnter={() => onHoverIndex(idx)}
          onMouseDown={event => event.preventDefault()}
          onClick={() => onSelectItem({ kind: 'row', row })}
        >
          <span className="sx-search-thumb" aria-hidden="true">
            <CourseCover
              course={row.course}
              isOffline={isOffline}
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </span>
          <span className="sx-search-item-text">
            <span className="sx-search-item-title">{row.title}</span>
            <span className="sx-search-item-meta">{row.meta}</span>
          </span>
        </button>
      )
    }

    if (row.kind === 'lesson') {
      return (
        <button
          key={row.id}
          id={optionId}
          type="button"
          role="option"
          aria-selected={isActive}
          aria-label={`${row.title}, ${row.meta}`}
          data-active={isActive || undefined}
          data-testid="search-result-row"
          data-result-kind="lesson"
          className="sx-search-item"
          onMouseEnter={() => onHoverIndex(idx)}
          onMouseDown={event => event.preventDefault()}
          onClick={() => onSelectItem({ kind: 'row', row })}
        >
          <span className="sx-search-icon-cell">
            <LessonStatusMark status={row.lesson.status} />
          </span>
          <span className="sx-search-item-text">
            <span className="sx-search-item-title">{row.title}</span>
            <span className="sx-search-item-meta">{row.meta}</span>
          </span>
        </button>
      )
    }

    return (
      <button
        key={row.id}
        id={optionId}
        type="button"
        role="option"
        aria-selected={isActive}
        aria-label={`${row.title}, action`}
        data-active={isActive || undefined}
        data-testid="search-result-row"
        data-result-kind="setting"
        className="sx-search-item sx-search-item-setting"
        onMouseEnter={() => onHoverIndex(idx)}
        onMouseDown={event => event.preventDefault()}
        onClick={() => onSelectItem({ kind: 'row', row })}
      >
        <span className="sx-search-icon-cell sx-search-setting-icon">
          <SettingRowIcon
            icon={row.setting.icon}
            action={row.setting.action}
            soundOn={soundOn}
          />
        </span>
        <span className="sx-search-item-text">
          <span className="sx-search-item-title">{row.title}</span>
        </span>
      </button>
    )
  }

  return (
    <>
      {panelState === 'open' && (
        <div
          className="sx-search-backdrop"
          aria-hidden="true"
          onMouseDown={event => {
            event.preventDefault()
            onClose()
          }}
        />
      )}
      <div
        id={panelId}
        ref={node => {
          listRef.current = node
          panelNodeRef?.(node)
        }}
        className="sx-search-panel"
        data-state={panelState}
        role="listbox"
        aria-label="Search results"
        data-testid="search-results-panel"
        onAnimationEnd={onPanelAnimationEnd}
      >
        <div className="sx-sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        {/* Before typing: current course lessons (when inside a course), then Recent / Your Courses */}
        {!trimmed && (
          courseLessons.length > 0 || recent.length > 0 ? (
            <div className="sx-search-groups">
              {courseLessons.length > 0 && (
                <div
                  className="sx-search-group"
                  role="group"
                  aria-label={courseLessonsLabel}
                  data-testid="search-group-course-lessons"
                >
                  <div className="sx-search-group-heading">{courseLessonsLabel}</div>
                  {courseLessons.map(lesson => {
                    const idx = runningIndex
                    runningIndex += 1
                    const isActive = idx === activeIndex
                    const meta =
                      lesson.status === 'locked' && lesson.lockedBy
                        ? `Locked, finish Lesson ${lesson.lockedBy.number} first`
                        : lessonMarkLine(lesson.status)
                    return (
                      <button
                        key={lesson.path}
                        id={getOptionElementId(panelId, idx)}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        aria-label={`${lesson.title}, ${meta}`}
                        data-active={isActive || undefined}
                        data-testid="search-course-lesson-row"
                        data-lesson-status={lesson.status}
                        className="sx-search-item"
                        onMouseEnter={() => onHoverIndex(idx)}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => onSelectItem({ kind: 'course-lesson', lesson })}
                      >
                        <span className="sx-search-icon-cell">
                          <LessonStatusMark status={lesson.status} />
                        </span>
                        <span className="sx-search-item-text">
                          <span className="sx-search-item-title">{lesson.title}</span>
                          <span className="sx-search-item-meta">{meta}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              {recent.length > 0 && (
                <div
                  className="sx-search-group"
                  role="group"
                  aria-label={recentLabel}
                  data-testid="search-group-recent"
                >
                  <div className="sx-search-group-heading">{recentLabel}</div>
                  {recent.map(entry => {
                    const idx = runningIndex
                    runningIndex += 1
                    const isActive = idx === activeIndex
                    return (
                      <button
                        key={entry.path}
                        id={getOptionElementId(panelId, idx)}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        aria-label={`${entry.title}, ${entry.meta}`}
                        data-active={isActive || undefined}
                        data-testid="search-recent-row"
                        className="sx-search-item"
                        onMouseEnter={() => onHoverIndex(idx)}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => onSelectItem({ kind: 'recent', entry })}
                      >
                        <span className="sx-search-thumb" aria-hidden="true">
                          <CourseCover
                            course={makeThumbCourse(entry)}
                            showBadgeSlot={false}
                            showProgressLine={false}
                          />
                        </span>
                        <span className="sx-search-item-text">
                          <span className="sx-search-item-title">{entry.title}</span>
                          <span className="sx-search-item-meta">{entry.meta}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <p className="sx-search-hint" data-testid="search-empty-hint">
                Type to find a course, a lesson or a setting such as dark mode.
              </p>
            </div>
          ) : (
            <StateBlock
              compact
              art="search"
              title="Search Syntax"
              description="Search for a course, a lesson or a setting."
              testId="search-empty-prompt"
              className="sx-search-state"
            />
          )
        )}

        {/* Single expanded group ("See all ...") */}
        {trimmed && expandedGroup && (
          <div
            className="sx-search-group"
            role="group"
            aria-label={expandedGroup.label}
            data-testid={`search-expanded-${expandedGroup.id}`}
          >
            <div className="sx-search-expanded-head">
              <button
                type="button"
                className="sx-search-back-btn sx-pressable"
                aria-label="Back to all results"
                data-testid="search-expanded-back"
                onMouseDown={event => event.preventDefault()}
                onClick={onExitExpandedGroup}
              >
                <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="sx-search-expanded-title">{expandedGroup.label}</span>
            </div>
            {expandedGroup.allRows.map(row => renderResultRow(row))}
          </div>
        )}

        {/* Grouped results */}
        {trimmed && !expandedGroup && !hasNothingFound && (
          <div className="sx-search-groups">
            {groups.map(group => (
              <div
                key={group.id}
                className="sx-search-group"
                role="group"
                aria-label={group.label}
                data-testid={`search-group-${group.id}`}
              >
                <div className="sx-search-group-heading">{group.label}</div>
                {group.isLoadingPlaceholder ? (
                  <div
                    className="sx-search-skeleton-list"
                    data-testid="search-catalog-loading"
                    role="status"
                    aria-label="Loading more courses"
                  >
                    {[0, 1].map(i => (
                      <div key={i} className="sx-search-skeleton-row" aria-hidden="true">
                        <LoadingBlock
                          width={44}
                          height={33}
                          label="Loading course thumbnail"
                          className="sx-search-skeleton-thumb"
                        />
                        <span className="sx-search-skeleton-lines">
                          <LoadingBlock
                            width="62%"
                            height={12}
                            label="Loading course title"
                            className="sx-search-skeleton-bar"
                          />
                          <LoadingBlock
                            width="34%"
                            height={10}
                            label="Loading course details"
                            className="sx-search-skeleton-bar"
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  group.rows.map(row => renderResultRow(row))
                )}
              </div>
            ))}
          </div>
        )}

        {/* Nothing found or catalog load error when no local items match */}
        {hasNothingFound && (
          <div
            id={getOptionElementId(panelId, 0)}
            role="option"
            aria-selected={activeIndex === 0}
            data-active={activeIndex === 0 || undefined}
            className="sx-search-state-option"
            onMouseEnter={() => onHoverIndex(0)}
            onMouseDown={event => event.preventDefault()}
          >
            {!isOffline && catalogStatus === 'failed' ? (
              <StateBlock
                compact
                art="failed"
                role="alert"
                title="Couldn't Load the List"
                description="Showing items on this device only. Check your connection, or add a course from a file or a link."
                primaryAction={{
                  label: 'Add a Course',
                  onClick: () => onSelectItem({ kind: 'nothing-found-add' }),
                  testId: 'search-nothing-add',
                }}
                testId="search-catalog-error"
                className="sx-search-state"
              />
            ) : (
              <StateBlock
                compact
                art="search"
                title={`Nothing matches "${quoted}"`}
                description="Try a shorter word, or add a course from a file or a link."
                primaryAction={{
                  label: 'Add a Course',
                  onClick: () => onSelectItem({ kind: 'nothing-found-add' }),
                  testId: 'search-nothing-add',
                }}
                testId="search-nothing-found"
                className="sx-search-state"
              />
            )}
          </div>
        )}

        {/* Offline quiet footer */}
        {trimmed && isOffline && (
          <p className="sx-search-offline-note" data-testid="search-offline-note">
            Offline. Showing what is on this device.
          </p>
        )}

        {/* Fenced extension slot at the end of results */}
        <Slot
          id="search.results.end@1"
          model={{ query: trimmed }}
          className="sx-search-end-slot"
        />
      </div>
    </>
  )
}
