import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { openCreate } from '../create/createSheetState'
import { useLocation, useSearch } from 'wouter'
import { usePageVisible } from '../frame/pageVisibility'
import { logDebug, logInfo, logWarn } from '../core/log'
import { Part, Slot } from '../slots/Part'
import { CourseTile } from '../ui/card'
import { CountMark } from '../ui/countMark'
import { Key } from '../ui/key'
import {
  readLastKnownCourseCount,
  recordCourseOpened,
  useLibraryCourses,
  type LibraryLoadStatus,
} from './libraryData'
import {
  buildLibraryUrl,
  filterAndOrderCourses,
  formatCardAriaLabel,
  formatLibraryCount,
  getAvailableSubjects,
  getCourseState,
  getVisibleStripStates,
  matchesSearch,
  parseAddedCourseFromSearch,
  parseStripStateFromSearch,
  parseSubjectFromSearch,
  readSavedOrder,
  saveOrder,
  STRIP_STATE_LABELS,
  type LibraryCourse,
  type LibraryOrder,
  type LibraryStripState,
} from './libraryModel'
import {
  EmptyLibraryState,
  FailedLibraryState,
  LibraryLoadingSkeleton,
  NothingFoundState,
  OfflineEmptyLibraryState,
} from './LibraryStates'
import { LibraryStrip } from './LibraryStrip'
import { LibraryViewMenu } from './LibraryViewMenu'
import './library.css'

export interface LibraryPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onSearchAllOfSyntax: () => void
  searchActionSignal?: { kind: 'enter' | 'down'; seq: number } | null
  coursesOverride?: LibraryCourse[]
  statusOverride?: LibraryLoadStatus
  isOfflineOverride?: boolean
  loadingTimeoutMs?: number
  samplesOverride?: boolean
  /**
   * The one place a switch between ways of showing the Library sits (for example the classes plan's Classes and
   * All Courses): the start of the controls row. Nothing is there today.
   */
  modeSwitch?: ReactNode
  /**
   * The courses in labelled groups, each its own even grid under a name and one quiet line. Left out, the Library is
   * one grid. Whatever shows the Library grouped (classes, later) passes these in; the Library only lays them out.
   */
  sections?: LibrarySection[]
}

export interface LibrarySection {
  id: string
  title: string
  detail?: string
  courseIds: string[]
}

const DEFAULT_LOADING_TIMEOUT_MS = 8000

function usePrefersReducedMotion(): boolean {
  const [mediaReduced, setMediaReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setMediaReduced(mq.matches)
    const onChange = (event: MediaQueryListEvent) => setMediaReduced(event.matches)
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    return undefined
  }, [])

  return mediaReduced
}

interface LibraryCardItemProps {
  course: LibraryCourse
  isOffline: boolean
  justAdded: boolean
  onOpen: (course: LibraryCourse) => void
  registerCardRef: (courseId: string, el: HTMLElement | null) => void
}

// Memoized so a tab switch, which re-renders LibraryPage through usePageVisible,
// does not re-render every card whose props are unchanged.
const LibraryCardItem = memo(function LibraryCardItem({
  course,
  isOffline,
  justAdded,
  onOpen,
  registerCardRef,
}: LibraryCardItemProps) {
  const state = getCourseState(course)
  const unavailable = isOffline && Boolean(course.needsConnection)
  // One quiet line, as on Home: where you are, or how long the course is.
  const metaText = unavailable
    ? 'Needs a connection'
    : course.disabled
      ? 'Turned off'
      : course.loadFailed
        ? "Didn't load"
        : state === 'finished'
          ? 'Finished'
          : state === 'in-progress'
            ? `Lesson ${Math.min(course.completedLessons + 1, course.totalLessons)} of ${course.totalLessons}`
            : `${course.totalLessons} ${course.totalLessons === 1 ? 'lesson' : 'lessons'}`
  const showSteps = !unavailable && !course.disabled && !course.loadFailed && state === 'in-progress'

  const ariaLabel = formatCardAriaLabel(course, isOffline)
  const setCardRef = useCallback(
    (el: HTMLElement | null) => {
      registerCardRef(course.id, el)
    },
    [course.id, registerCardRef],
  )

  return (
    <li className="sx-lib-grid-item">
      <CourseTile
        ref={setCardRef}
        course={course}
        href={unavailable ? undefined : `#/course/${encodeURIComponent(course.id)}`}
        onOpen={() => onOpen(course)}
        ariaLabel={ariaLabel}
        meta={metaText}
        steps={showSteps ? { total: course.totalLessons, done: course.completedLessons } : null}
        finished={state === 'finished'}
        justAdded={justAdded}
        showBadgeSlot={true}
        testId="library-course-card"
      />
    </li>
  )
})

export function LibraryPage({
  searchValue,
  onSearchChange,
  onNavigate,
  onSearchAllOfSyntax,
  searchActionSignal = null,
  coursesOverride,
  statusOverride,
  isOfflineOverride,
  loadingTimeoutMs = DEFAULT_LOADING_TIMEOUT_MS,
  samplesOverride,
  modeSwitch,
  sections,
}: LibraryPageProps) {
  const [, setLocation] = useLocation()
  const searchString = useSearch()
  const reducedMotion = usePrefersReducedMotion()

  const liveData = useLibraryCourses({ samples: samplesOverride })
  const courses = coursesOverride ?? liveData.courses
  const baseStatus: LibraryLoadStatus = statusOverride ?? liveData.status

  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const [timedOut, setTimedOut] = useState(false)
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [addedAnnouncement, setAddedAnnouncement] = useState<string | null>(null)

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map())
  const lastSearchSeqRef = useRef<number>(0)

  const registerCardRef = useCallback((courseId: string, el: HTMLElement | null) => {
    if (el) cardRefs.current.set(courseId, el)
    else cardRefs.current.delete(courseId)
  }, [])

  const isOffline =
    isOfflineOverride !== undefined
      ? isOfflineOverride
      : liveData.previewOffline || browserOffline

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true)
    const onOnline = () => setBrowserOffline(false)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  // 8-second loading timeout falls back to the failed state (library.md 7.4)
  useEffect(() => {
    if (baseStatus !== 'loading') {
      setTimedOut(false)
      return
    }
    const timer = window.setTimeout(() => {
      setTimedOut(true)
      logWarn('library', 'library.load_timeout', 'Library courses did not arrive within 8 seconds.')
    }, loadingTimeoutMs)
    return () => window.clearTimeout(timer)
  }, [baseStatus, loadingTimeoutMs])

  const effectiveStatus: LibraryLoadStatus =
    baseStatus === 'loading' && timedOut ? 'failed' : baseStatus

  const totalCount = courses.length
  const showControls = effectiveStatus === 'ready' && totalCount >= 5

  const visibleStates = useMemo(() => getVisibleStripStates(courses), [courses])
  const availableSubjects = useMemo(() => getAvailableSubjects(courses), [courses])
  // The strip holds the progress choices; the subjects live in the filter
  // button's menu (owner 12-09), and the two narrow the view together.
  const showStrip = showControls && visibleStates.length > 1

  // Active strip state and subject filter live in the URL (?show=...&subject=...)
  const activeSubject: string | null = useMemo(() => {
    if (!showControls) return null
    return parseSubjectFromSearch(searchString, availableSubjects)
  }, [showControls, searchString, availableSubjects])

  const activeState: LibraryStripState = useMemo(() => {
    if (!showStrip) return 'all'
    return parseStripStateFromSearch(searchString, visibleStates)
  }, [showStrip, searchString, visibleStates])

  // Handle a newly added course (?added=<id>): open on All, scroll into view, outline once
  const pageVisible = usePageVisible()
  const addedParam = useMemo(() => parseAddedCourseFromSearch(searchString), [searchString])
  useEffect(() => {
    if (!pageVisible || !addedParam || effectiveStatus !== 'ready') return
    const target = courses.find(c => c.id === addedParam)
    if (!target) return
    setJustAddedId(target.id)
    setAddedAnnouncement(`${target.name} was added to your Library.`)
    logInfo('library', 'library.course_added_revealed', `Revealed newly added course "${target.name}".`, {
      courseId: target.id,
    })

    const scrollTimer = window.setTimeout(() => {
      const el = cardRefs.current.get(target.id)
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        })
      }
    }, 60)

    const clearTimer = window.setTimeout(
      () => {
        setJustAddedId(null)
      },
      reducedMotion ? 2000 : 1600,
    )

    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(clearTimer)
    }
  }, [pageVisible, addedParam, courses, effectiveStatus, reducedMotion])

  const effectiveOrder: LibraryOrder = showControls ? order : 'active'

  const filteredCourses = useMemo(
    () =>
      filterAndOrderCourses(courses, {
        state: activeState,
        subject: showControls ? activeSubject : null,
        query: searchValue,
        order: effectiveOrder,
      }),
    [courses, activeState, showControls, activeSubject, searchValue, effectiveOrder],
  )

  // TRIAL ONLY: ?libraryPreview=sections groups the samples by subject, to prove the grouped layout. Classes will pass
  // their own sections; this preview is not a feature.
  const previewSections = useMemo<LibrarySection[] | undefined>(() => {
    if (typeof location === 'undefined' || new URLSearchParams(location.search).get('libraryPreview') !== 'sections') return undefined
    const bySubject = new Map<string, string[]>()
    for (const course of courses) {
      const key = course.subject ?? 'Other'
      bySubject.set(key, [...(bySubject.get(key) ?? []), course.id])
    }
    return [...bySubject].map(([subject, courseIds]) => ({ id: subject, title: subject, detail: `${courseIds.length} courses`, courseIds }))
  }, [courses])
  const shownSections = sections ?? previewSections

  // Each section keeps the Library's filter and order; a section left empty by them is not shown.
  const groups = useMemo(() => {
    if (!shownSections?.length) return null
    const byId = new Map(filteredCourses.map(course => [course.id, course]))
    return shownSections
      .map(section => ({
        ...section,
        courses: section.courseIds.map(id => byId.get(id)).filter((course): course is LibraryCourse => Boolean(course)),
      }))
      .filter(section => section.courses.length > 0)
  }, [shownSections, filteredCourses])

  // Count how many courses across the whole Library match the typed search query
  const allSearchMatchesCount = useMemo(() => {
    if (!searchValue.trim()) return totalCount
    return courses.filter(course => matchesSearch(course, searchValue)).length
  }, [courses, searchValue, totalCount])

  const isNarrowed =
    activeState !== 'all' ||
    (showControls && activeSubject !== null) ||
    searchValue.trim().length > 0

  // Track view-key changes after mount for a single short opacity transition on the settled grid (C65).
  const filterKey = `${activeState}:${activeSubject ?? ''}:${effectiveOrder}:${searchValue.trim()}`
  const prevFilterKeyRef = useRef<string>(filterKey)
  const [hasFilterChanged, setHasFilterChanged] = useState(false)
  useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey
      setHasFilterChanged(true)
    }
  }, [filterKey])

  const handleSelectState = useCallback(
    (nextState: LibraryStripState) => {
      if (nextState === activeState) return
      logDebug('library', 'library.filter_changed', `Changed Library filter to ${nextState}.`, {
        from: activeState,
        to: nextState,
      })
      setLocation(buildLibraryUrl({ state: nextState, subject: activeSubject }))
    },
    [activeState, activeSubject, setLocation],
  )

  // A subject keeps the progress choice: "In Progress" and "Math" together.
  const handleSelectSubject = useCallback(
    (nextSubject: string | null) => {
      if (nextSubject === activeSubject) return
      logDebug('library', 'library.subject_changed', `Changed Library subject to ${nextSubject ?? 'all subjects'}.`, {
        from: activeSubject,
        to: nextSubject,
        state: activeState,
      })
      setLocation(buildLibraryUrl({ state: activeState, subject: nextSubject }))
    },
    [activeState, activeSubject, setLocation],
  )

  const handleSelectOrder = useCallback((nextOrder: LibraryOrder) => {
    setOrder(nextOrder)
    saveOrder(nextOrder)
  }, [])

  const handleResetFilters = useCallback(() => {
    if (activeState !== 'all' || activeSubject !== null) {
      setLocation(buildLibraryUrl({ state: 'all', subject: null }))
    }
  }, [activeState, activeSubject, setLocation])

  const handleShowAllMatches = useCallback(() => {
    if (activeState !== 'all' || activeSubject !== null) {
      setLocation(buildLibraryUrl({ state: 'all', subject: null }))
    }
  }, [activeState, activeSubject, setLocation])

  const handleClearSearch = useCallback(() => {
    onSearchChange('')
  }, [onSearchChange])

  const handleOpenCourse = useCallback(
    (course: LibraryCourse) => {
      if (isOffline && course.needsConnection) return
      recordCourseOpened(course.id)
      logInfo('course', 'course.opened', `Opened course "${course.name}".`, {
        courseId: course.id,
        courseName: course.name,
        source: 'library',
        state: getCourseState(course),
      })
      onNavigate(`/course/${encodeURIComponent(course.id)}`)
    },
    [isOffline, onNavigate],
  )

  const handleRetry = useCallback(() => {
    setTimedOut(false)
    liveData.retry()
  }, [liveData])

  // Active filter label for filtered nothing-found copy
  const activeFilterLabel = useMemo(() => {
    const parts: string[] = []
    if (activeState !== 'all') parts.push(STRIP_STATE_LABELS[activeState])
    if (showControls && activeSubject) parts.push(activeSubject)
    return parts.length > 0 ? parts.join(', ') : null
  }, [activeState, showControls, activeSubject])

  // Respond to Enter and ArrowDown from the frame's search field while on /library
  useEffect(() => {
    if (!searchActionSignal || searchActionSignal.seq === lastSearchSeqRef.current) return
    lastSearchSeqRef.current = searchActionSignal.seq
    if (effectiveStatus !== 'ready' || totalCount === 0) return

    if (searchActionSignal.kind === 'down') {
      const first = filteredCourses[0]
      if (first) {
        cardRefs.current.get(first.id)?.focus()
      }
      return
    }

    if (searchActionSignal.kind === 'enter') {
      const first = filteredCourses.find(c => !(isOffline && c.needsConnection))
      if (first) {
        handleOpenCourse(first)
        return
      }
      if (searchValue.trim()) {
        if (activeFilterLabel && allSearchMatchesCount > 0) {
          handleShowAllMatches()
        } else if (isOffline) {
          handleClearSearch()
        } else {
          onSearchAllOfSyntax()
        }
      }
    }
  }, [
    searchActionSignal,
    effectiveStatus,
    totalCount,
    filteredCourses,
    isOffline,
    handleOpenCourse,
    searchValue,
    activeFilterLabel,
    allSearchMatchesCount,
    handleShowAllMatches,
    handleClearSearch,
    onSearchAllOfSyntax,
  ])

  const isEmpty = effectiveStatus === 'ready' && totalCount === 0
  const isFailed = effectiveStatus === 'failed'
  const isLoading = effectiveStatus === 'loading'
  const hideHeaderExtras = isEmpty || isFailed

  const countText = isLoading
    ? 'Loading your courses'
    : hideHeaderExtras
      ? ''
      : formatLibraryCount(filteredCourses.length, totalCount, isNarrowed)

  const useNumericCountMark = !isLoading && !isNarrowed && !hideHeaderExtras

  const lastKnownCount = useMemo(() => readLastKnownCourseCount(), [])

  const gridAriaLabel = `Your Courses, ${filteredCourses.length} ${
    filteredCourses.length === 1 ? 'item' : 'items'
  }`

  const gridModel = useMemo(
    () => ({
      count: filteredCourses.length,
      total: totalCount,
      activeState,
      activeSubject,
      searchValue,
    }),
    [filteredCourses.length, totalCount, activeState, activeSubject, searchValue],
  )

  const renderCard = (course: LibraryCourse) => (
    <LibraryCardItem
      key={course.id}
      course={course}
      isOffline={isOffline}
      justAdded={justAddedId === course.id}
      onOpen={handleOpenCourse}
      registerCardRef={registerCardRef}
    />
  )

  const makeTile =
    searchValue.trim().length === 0 ? (
      <li className="sx-lib-grid-item">
        <a
          href="#/create"
          className="sx-course-tile is-make"
          data-testid="library-make-course"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            logInfo('library', 'library.make_course', 'Opened Create from the end of the Library.', {})
            openCreate('library-end')
          }}
        >
          <span className="sx-course-tile-plus" aria-hidden="true">
            <Plus size={24} strokeWidth={2.25} />
          </span>
          <span className="sx-course-tile-words">
            <span className="sx-course-tile-name">Make Your Own Course</span>
            <span className="sx-course-tile-meta">With the AI you already use</span>
          </span>
        </a>
      </li>
    ) : null

  return (
    <section className="sx-lib-page" data-testid="page-library">
      <div className="sx-lib-title-row">
        <h1 className="sx-lib-title">Library</h1>
        {!hideHeaderExtras && (
          <CountMark
            value={useNumericCountMark ? totalCount : undefined}
            label={countText}
            className="sx-lib-count-desk"
            aria-live="polite"
            role={isLoading ? 'status' : undefined}
            data-testid="library-count"
          >
            {useNumericCountMark ? undefined : countText}
          </CountMark>
        )}
        {!hideHeaderExtras && (
          <Part id="library.add-button@1" model={{ onNavigate }}>
            <Key
              tone="quiet"
              size="small"
              width="words"
              href="#/add"
              className="sx-lib-add-btn"
              data-testid="library-add-course"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate('/add')
              }}
            >
              <Plus aria-hidden="true" />
              Add a Course
            </Key>
          </Part>
        )}
      </div>

      {addedAnnouncement && (
        <span className="sx-sr-only" role="status" aria-live="polite">
          {addedAnnouncement}
        </span>
      )}

      {effectiveStatus === 'ready' && totalCount > 0 && (
        <div
          className={`sx-lib-controls-row${showControls ? '' : ' is-count-only-phone'}`}
          data-testid="library-controls-row"
        >
          {modeSwitch && <div className="sx-lib-mode">{modeSwitch}</div>}
          {showStrip && (
            <Part
              id="library.strip@1"
              model={{
                states: visibleStates,
                subjects: availableSubjects,
                activeState,
                activeSubject,
                onSelect: handleSelectState,
              }}
              className="sx-part-token-scope"
            >
              <LibraryStrip
                states={visibleStates}
                activeState={activeState}
                onSelect={handleSelectState}
              />
            </Part>
          )}

          <CountMark
            value={useNumericCountMark ? totalCount : undefined}
            label={countText}
            className="sx-lib-count-phone"
            aria-hidden="true"
            data-testid="library-count-phone"
          >
            {useNumericCountMark ? undefined : countText}
          </CountMark>

          {showControls && (
            <LibraryViewMenu
              activeOrder={order}
              onSelectOrder={handleSelectOrder}
              subjects={availableSubjects}
              activeSubject={activeSubject}
              onSelectSubject={handleSelectSubject}
            />
          )}
        </div>
      )}

      <Slot
        id="library.before-grid@1"
        model={gridModel}
        className="sx-lib-before-grid-slot"
      />

      {isLoading ? (
        <LibraryLoadingSkeleton lastKnownCount={lastKnownCount} />
      ) : isFailed ? (
        <FailedLibraryState
          onTryAgain={handleRetry}
          onGoHome={() => onNavigate('/')}
        />
      ) : isEmpty ? (
        isOffline ? (
          <OfflineEmptyLibraryState
            onAddCourse={() => onNavigate('/add')}
            onTryAgain={handleRetry}
          />
        ) : (
          <EmptyLibraryState onAddCourse={() => onNavigate('/add')} />
        )
      ) : filteredCourses.length === 0 ? (
        <NothingFoundState
          query={searchValue}
          filterLabel={activeFilterLabel}
          otherMatchCount={allSearchMatchesCount}
          isOffline={isOffline}
          onSearchAllOfSyntax={onSearchAllOfSyntax}
          onShowAllMatches={handleShowAllMatches}
          onClearSearch={handleClearSearch}
          onShowAllCourses={handleResetFilters}
          onMakeCourse={() => {
            const words = searchValue.trim()
            logInfo('library', 'library.make_course', 'Offered to make a course from a search that found nothing.', { words })
            openCreate('library-search', words)
          }}
        />
      ) : (
        <>
          <Part id="library.grid@1" model={gridModel}>
            {groups ? (
              <div className={hasFilterChanged && !reducedMotion ? 'sx-lib-sections is-updating' : 'sx-lib-sections'} key={hasFilterChanged && !reducedMotion ? filterKey : 'grid'}>
                {groups.map((group, index) => (
                  <section key={group.id} className="sx-lib-section" aria-labelledby={`library-section-${index}`}>
                    <div className="sx-lib-section-head">
                      <h2 id={`library-section-${index}`} className="sx-lib-section-title">
                        {group.title}
                      </h2>
                      {group.detail && <span className="sx-lib-section-detail">{group.detail}</span>}
                    </div>
                    <ul className="sx-lib-grid" role="list" aria-label={group.title} data-testid={index === 0 ? 'library-grid' : undefined}>
                      {group.courses.map(renderCard)}
                      {index === groups.length - 1 && makeTile}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <ul
                key={hasFilterChanged && !reducedMotion ? filterKey : 'grid'}
                className={hasFilterChanged && !reducedMotion ? 'sx-lib-grid is-updating' : 'sx-lib-grid'}
                role="list"
                aria-label={gridAriaLabel}
                data-testid="library-grid"
              >
                {filteredCourses.map(renderCard)}
                {makeTile}
              </ul>
            )}
          </Part>

          {searchValue.trim().length > 0 && (
            <button
              type="button"
              className="sx-lib-search-more sx-pressable"
              data-testid="library-search-all"
              onClick={onSearchAllOfSyntax}
            >
              Search All of Syntax
            </button>
          )}
        </>
      )}
    </section>
  )
}
