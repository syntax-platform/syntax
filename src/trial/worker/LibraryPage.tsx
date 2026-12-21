import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { logInfo, logWarn } from '../../site/log'
import { CourseCover } from '../../site/components/CourseCover'
import {
  readLastKnownCourseCount,
  recordCourseOpened,
  useLibraryCourses,
  type LibraryLoadStatus,
} from '../../site/library/libraryData'
import {
  buildLibraryUrlForState,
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
  readSavedOrder,
  saveOrder,
  STRIP_STATE_LABELS,
  type LibraryCourse,
  type LibraryOrder,
  type LibraryStripState,
} from '../../site/library/libraryModel'
import {
  EmptyLibraryState,
  FailedLibraryState,
  LibraryLoadingSkeleton,
  NothingFoundState,
  OfflineEmptyLibraryState,
} from '../../site/library/LibraryStates'
import { LibraryStrip } from '../../site/library/LibraryStrip'
import { LibraryViewMenu } from '../../site/library/LibraryViewMenu'
import type { LibraryPageProps } from '../../site/library/LibraryPage'
import '../../site/library/library.css'
import {
  useWorkerBatchSync,
  WorkerPart,
  WorkerSlot,
  WorkerStatusBar,
} from './HostRenderer'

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

export function WorkerLibraryPage({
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
  const [activeSubject, setActiveSubject] = useState<string | null>(null)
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

  useEffect(() => {
    if (activeSubject && !availableSubjects.includes(activeSubject)) {
      setActiveSubject(null)
    }
  }, [activeSubject, availableSubjects])

  const activeState: LibraryStripState = useMemo(() => {
    if (!showStrip) return 'all'
    return parseStripStateFromSearch(searchString, visibleStates)
  }, [showStrip, searchString, visibleStates])

  const addedParam = useMemo(() => parseAddedCourseFromSearch(searchString), [searchString])
  useEffect(() => {
    if (!addedParam || effectiveStatus !== 'ready') return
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
      () => setJustAddedId(null),
      reducedMotion ? 2000 : 1600,
    )

    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(clearTimer)
    }
  }, [addedParam, courses, effectiveStatus, reducedMotion])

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
      setLocation(buildLibraryUrlForState(nextState))
    },
    [activeState, setLocation],
  )

  const handleSelectOrder = useCallback((nextOrder: LibraryOrder) => {
    setOrder(nextOrder)
    saveOrder(nextOrder)
  }, [])

  const handleResetFilters = useCallback(() => {
    setActiveSubject(null)
    if (activeState !== 'all') {
      setLocation(buildLibraryUrlForState('all'))
    }
  }, [activeState, setLocation])

  const handleShowAllMatches = useCallback(() => {
    setActiveSubject(null)
    if (activeState !== 'all') {
      setLocation(buildLibraryUrlForState('all'))
    }
  }, [activeState, setLocation])

  const handleClearSearch = useCallback(() => {
    onSearchChange('')
  }, [onSearchChange])

  const handleOpenCourse = useCallback(
    (course: LibraryCourse) => {
      if (isOffline && course.needsConnection) return
      recordCourseOpened(course.id)
      onNavigate(`/course/${encodeURIComponent(course.id)}`)
    },
    [isOffline, onNavigate],
  )

  const handleRetry = useCallback(() => {
    setTimedOut(false)
    liveData.retry()
  }, [liveData])

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = []
    if (activeState !== 'all') parts.push(STRIP_STATE_LABELS[activeState])
    if (showControls && activeSubject) parts.push(activeSubject)
    return parts.length > 0 ? parts.join(', ') : null
  }, [activeState, showControls, activeSubject])

  useEffect(() => {
    if (!searchActionSignal || searchActionSignal.seq === lastSearchSeqRef.current) return
    lastSearchSeqRef.current = searchActionSignal.seq
    if (effectiveStatus !== 'ready' || totalCount === 0) return

    if (searchActionSignal.kind === 'down') {
      const first = filteredCourses[0]
      if (first) cardRefs.current.get(first.id)?.focus()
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

  const gridDepKey = `${filteredCourses.length}:${totalCount}:${activeState}:${activeSubject ?? ''}:${searchValue}`
  const cardIdsKey = useMemo(
    () => `${filteredCourses.length}:${filteredCourses[0]?.id ?? ''}:${filteredCourses.at(-1)?.id ?? ''}:${isOffline}:${justAddedId ?? ''}`,
    [filteredCourses, isOffline, justAddedId],
  )

  const gridItems = useMemo(() => [{ key: 'single', model: gridModel }], [gridModel])
  const coverItems = useMemo(
    () =>
      filteredCourses.map(course => ({
        key: course.id,
        model: { course, isOffline, justAdded: justAddedId === course.id },
      })),
    [filteredCourses, isOffline, justAddedId],
  )
  const badgeItems = useMemo(
    () => filteredCourses.map(course => ({ key: course.id, model: { course } })),
    [filteredCourses],
  )

  // Dispatch batched worker render requests for active targets
  useWorkerBatchSync('library.before-grid@1', 'add', gridItems, gridDepKey)
  useWorkerBatchSync('library.grid@1', 'wrap', gridItems, gridDepKey)
  useWorkerBatchSync('library.grid@1', 'replace', gridItems, gridDepKey)
  useWorkerBatchSync('library.card.cover@1', 'replace', coverItems, cardIdsKey)
  useWorkerBatchSync('library.card.badge@1', 'add', badgeItems, cardIdsKey)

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
          <WorkerPart id="library.card.cover@1" itemKey={course.id}>
            <CourseCover
              course={course}
              isOffline={isOffline}
              justAdded={justAddedId === course.id}
              showBadgeSlot={false}
            />
          </WorkerPart>
          <div className="sx-lib-card-badge-anchor">
            <WorkerSlot
              id="library.card.badge@1"
              itemKey={course.id}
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

  const defaultGrid = shouldGlideCards ? (
    <ul
      className="sx-lib-grid"
      role="list"
      aria-label={gridAriaLabel}
      data-testid="library-grid"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {filteredCourses.map(course => (
          <motion.li
            key={course.id}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: 0.2, ease: GRID_EASE }}
            className="sx-lib-grid-item"
          >
            {renderCard(course)}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  ) : (
    <motion.ul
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
    </motion.ul>
  )

  return (
    <section className="sx-lib-page" data-testid="page-library">
      <WorkerStatusBar />

      <div className="sx-lib-title-row">
        <h1 className="sx-lib-title">Library</h1>
        {!hideHeaderExtras && (
          <span
            className="sx-lib-count-desk sx-lib-num"
            aria-live="polite"
            role={isLoading ? 'status' : undefined}
            data-testid="library-count"
          >
            {countText}
          </span>
        )}
        {!hideHeaderExtras && (
          <WorkerPart id="library.add-button@1">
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
          </WorkerPart>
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
            <WorkerPart id="library.strip@1" className="sx-part-token-scope">
              <LibraryStrip
                states={visibleStates}
                activeState={activeState}
                onSelect={handleSelectState}
              />
            </WorkerPart>
          )}

          <span
            className="sx-lib-count-phone sx-lib-num"
            aria-hidden="true"
            data-testid="library-count-phone"
          >
            {countText}
          </span>

          {showControls && (
            <LibraryViewMenu
              subjects={availableSubjects}
              activeSubject={activeSubject}
              activeOrder={order}
              onSelectSubject={setActiveSubject}
              onSelectOrder={handleSelectOrder}
            />
          )}
        </div>
      )}

      <WorkerSlot id="library.before-grid@1" className="sx-lib-before-grid-slot" />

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
          <WorkerPart id="library.grid@1">{defaultGrid}</WorkerPart>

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
