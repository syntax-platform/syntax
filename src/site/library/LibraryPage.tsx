import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { usePageVisible } from '../frame/pageVisibility'
import { Plus } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { logDebug, logInfo, logWarn } from '../log'
import { Part, Slot } from '../slots/Part'
import { CourseCover } from '../components/CourseCover'
import { CountMark } from '../ui/countMark'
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
  formatLessonProgressLine,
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
}

const GRID_EASE = [0.22, 1, 0.36, 1] as const
const GLIDE_LIMIT = 30
const DEFAULT_LOADING_TIMEOUT_MS = 8000

function usePrefersReducedMotion(): boolean {
  const fmReduced = useReducedMotion()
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

  return Boolean(fmReduced || mediaReduced)
}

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

  const cardRefs = useRef<Map<string, HTMLAnchorElement>>(new Map())
  const lastSearchSeqRef = useRef<number>(0)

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
  const showStrip = showControls && visibleStates.length > 1
  const availableSubjects = useMemo(() => getAvailableSubjects(courses), [courses])

  // Active strip state and subject filter live in the URL (?show=...&subject=...)
  const activeState: LibraryStripState = useMemo(() => {
    if (!showStrip) return 'all'
    return parseStripStateFromSearch(searchString, visibleStates)
  }, [showStrip, searchString, visibleStates])

  const activeSubject: string | null = useMemo(() => {
    if (!showControls) return null
    return parseSubjectFromSearch(searchString, availableSubjects)
  }, [showControls, searchString, availableSubjects])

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

  // Count how many courses across the whole Library match the typed search query
  const allSearchMatchesCount = useMemo(() => {
    if (!searchValue.trim()) return totalCount
    return courses.filter(course => matchesSearch(course, searchValue)).length
  }, [courses, searchValue, totalCount])

  const isNarrowed =
    activeState !== 'all' ||
    (showControls && activeSubject !== null) ||
    searchValue.trim().length > 0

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

  const handleSelectSubject = useCallback(
    (nextSubject: string | null) => {
      if (nextSubject === activeSubject) return
      logDebug('library', 'library.subject_changed', `Changed Library subject to ${nextSubject ?? 'all'}.`, {
        from: activeSubject,
        to: nextSubject,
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

  const lastKnownCount = useMemo(() => readLastKnownCourseCount(), [])
  const shouldGlideCards = !reducedMotion && filteredCourses.length <= GLIDE_LIMIT

  const gridAriaLabel = `Your courses, ${filteredCourses.length} ${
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

  const renderCard = (course: LibraryCourse) => {
    const state = getCourseState(course)
    const unavailable = isOffline && Boolean(course.needsConnection)
    const metaText = unavailable
      ? 'Needs a connection'
      : course.disabled
        ? 'Turned off'
        : course.loadFailed
          ? "Didn't load"
          : state === 'in-progress'
            ? formatLessonProgressLine(course.completedLessons, course.totalLessons)
            : ''

    const ariaLabel = formatCardAriaLabel(course, isOffline)
    const href = `#/course/${encodeURIComponent(course.id)}`

    return (
      <a
        ref={el => {
          if (el) cardRefs.current.set(course.id, el)
          else cardRefs.current.delete(course.id)
        }}
        href={unavailable ? undefined : href}
        className={`sx-lib-card${unavailable ? ' is-unavailable' : ''}`}
        aria-label={ariaLabel}
        aria-disabled={unavailable ? 'true' : undefined}
        tabIndex={unavailable ? -1 : undefined}
        data-testid="library-course-card"
        data-course-id={course.id}
        onClick={event => {
          if (unavailable) {
            event.preventDefault()
            return
          }
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          handleOpenCourse(course)
        }}
      >
        <div className="sx-lib-cover-slot-frame">
          <Part
            id="library.card.cover@1"
            model={{ course, isOffline, justAdded: justAddedId === course.id }}
          >
            <CourseCover
              course={course}
              isOffline={isOffline}
              justAdded={justAddedId === course.id}
              showBadgeSlot={false}
            />
          </Part>
          <div className="sx-lib-card-badge-anchor">
            <Slot
              id="library.card.badge@1"
              model={{ course }}
              className="sx-lib-card-badge-slot"
            />
          </div>
        </div>
        <div className="sx-lib-card-cap">
          <div className="sx-library-card-title" title={course.name}>
            {course.name}
          </div>
          <div className="sx-library-card-note sx-lib-num" aria-hidden="true">
            {metaText}
          </div>
        </div>
      </a>
    )
  }

  return (
    <section className="sx-lib-page" data-testid="page-library">
      <div className="sx-lib-title-row">
        <h1 className="sx-lib-title">Library</h1>
        {!hideHeaderExtras && (
          <CountMark
            className="sx-lib-count-desk"
            aria-live="polite"
            role={isLoading ? 'status' : undefined}
            data-testid="library-count"
          >
            {countText}
          </CountMark>
        )}
        {!hideHeaderExtras && (
          <Part id="library.add-button@1" model={{ onNavigate }}>
            <a
              href="#/add"
              className="sx-lib-add-btn sx-pressable"
              data-testid="library-add-course"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate('/add')
              }}
            >
              <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Add a course</span>
            </a>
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
          {showStrip && (
            <Part
              id="library.strip@1"
              model={{ states: visibleStates, activeState, onSelect: handleSelectState }}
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
            className="sx-lib-count-phone"
            aria-hidden="true"
            data-testid="library-count-phone"
          >
            {countText}
          </CountMark>

          {showControls && (
            <LibraryViewMenu
              subjects={availableSubjects}
              activeSubject={activeSubject}
              activeOrder={order}
              onSelectSubject={handleSelectSubject}
              onSelectOrder={handleSelectOrder}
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
        />
      ) : (
        <>
          <Part id="library.grid@1" model={gridModel}>
            {shouldGlideCards ? (
              <ul
                className="sx-lib-grid"
                role="list"
                aria-label={gridAriaLabel}
                data-testid="library-grid"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {filteredCourses.map(course => (
                    <m.li
                      key={course.id}
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, pointerEvents: 'none' }}
                      transition={{ duration: 0.2, ease: GRID_EASE }}
                      className="sx-lib-grid-item"
                    >
                      {renderCard(course)}
                    </m.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <m.ul
                key={`${activeState}:${activeSubject ?? ''}:${effectiveOrder}:${searchValue.trim()}`}
                initial={reducedMotion ? false : { opacity: 0.45 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reducedMotion ? 0 : 0.16, ease: GRID_EASE }}
                className="sx-lib-grid"
                role="list"
                aria-label={gridAriaLabel}
                data-testid="library-grid"
              >
                {filteredCourses.map(course => (
                  <li key={course.id} className="sx-lib-grid-item">
                    {renderCard(course)}
                  </li>
                ))}
              </m.ul>
            )}
          </Part>

          {searchValue.trim().length > 0 && (
            <button
              type="button"
              className="sx-lib-search-more sx-pressable"
              data-testid="library-search-all"
              onClick={onSearchAllOfSyntax}
            >
              Search all of Syntax
            </button>
          )}
        </>
      )}
    </section>
  )
}
