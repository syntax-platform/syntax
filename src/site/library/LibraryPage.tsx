import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  History,
  Pin,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { openCreate } from '../create/createSheetState'
import { realCourses } from '../courses/realCourses'
import { logDebug, logInfo, logWarn } from '../core/log'
import { usePageVisible } from '../frame/pageVisibility'
import { notify } from '../notice/notify'
import { Part, Slot } from '../slots/Part'
import { CourseTile, PlusTile } from '../ui/card'
import { ConfirmDialog, Dialog } from '../ui/dialog'
import { Key } from '../ui/key'
import { AddClassSheet } from './AddClassSheet'
import { buildEarnedCollectorCards } from './cards/earnedCards'
import { EarnedCardsCarousel } from './cards/EarnedCardsCarousel'
import { ClassDetailView } from './ClassDetailView'
import { ClassTile } from './ClassTile'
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
import { LibraryTopBar, type LibraryViewMode } from './LibraryTopBar'
import { LibraryViewMenu } from './LibraryViewMenu'
import { SchoolLibraryView } from './SchoolLibraryView'
import { markKey, type ClassDoc, type CourseCard, type School } from './shelf/model'
import {
  classesPage,
  hasClasses as shelfHasClasses,
  leaveClass,
  liveLine,
  liveLineWords,
  otherCourses,
  standingOf,
  wall,
} from './shelf/rules'
import { SchoolCrest } from './shelf/schoolCatalog'
import { chooseDemoPerson, useLibraryData, type ShelfCourse } from './shelfData'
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

const DEFAULT_LOADING_TIMEOUT_MS = 8000
const HIDE_FINISHED_STORAGE_KEY = 'syntax.library.hide-finished.v1'

const REAL_FALLBACK_BY_SUBJECT: Readonly<Record<string, string>> = {
  Math: 'sample-counting-arrangements',
  Science: 'sample-orbits-and-gravity',
  Physics: 'sample-springs-and-pendulums',
  Computing: 'sample-boolean-circuits',
  Data: 'sample-charts-that-tell-truth',
  English: 'sample-patterns-in-sound',
  History: 'sample-modular-clocks',
  Languages: 'sample-sorting-and-order',
  Art: 'sample-patterns-in-sound',
}

function readHideFinished(): boolean {
  try {
    return localStorage.getItem(HIDE_FINISHED_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function saveHideFinished(next: boolean): void {
  try {
    localStorage.setItem(HIDE_FINISHED_STORAGE_KEY, next ? '1' : '0')
  } catch {
    // Ignore storage errors.
  }
}

function shelfCourseToLibraryCourse(course: ShelfCourse): LibraryCourse {
  return {
    id: course.id,
    name: course.name,
    subject: course.subject,
    author: 'Syntax',
    completedLessons: course.finished,
    totalLessons: course.lessons,
    hasOpenedLesson: course.opened,
    lastOpenedAt: course.lastOpenedAt,
    addedAt: course.addedAt,
    finishedAt: course.lessons > 0 && course.finished >= course.lessons ? course.lastOpenedAt : null,
    hue: course.hue,
    art: course.art,
    needsConnection: course.needsConnection,
  }
}

interface LibraryTileItemProps {
  course: LibraryCourse
  isOffline: boolean
  justAdded: boolean
  onOpen: (course: LibraryCourse) => void
  registerCardRef: (courseId: string, el: HTMLAnchorElement | null) => void
}

const LibraryTileItem = memo(function LibraryTileItem({
  course,
  isOffline,
  justAdded,
  onOpen,
  registerCardRef,
}: LibraryTileItemProps) {
  const state = getCourseState(course)
  const unavailable = isOffline && Boolean(course.needsConnection)
  const line = unavailable
    ? 'Needs a connection'
    : course.disabled
      ? 'Turned off'
      : course.loadFailed
        ? "Didn't load"
        : state === 'finished'
          ? 'Finished'
          : state === 'in-progress'
            ? formatLessonProgressLine(course.completedLessons, course.totalLessons)
            : course.totalLessons > 0
              ? `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
              : 'Not Started'

  const ariaLabel = formatCardAriaLabel(course, isOffline)
  const href = unavailable ? undefined : `#/course/${encodeURIComponent(course.id)}`
  const setRef = useCallback(
    (el: HTMLAnchorElement | null) => {
      registerCardRef(course.id, el)
    },
    [course.id, registerCardRef],
  )

  return (
    <li className="sx-lib-tile-item">
      <CourseTile
        ref={setRef}
        course={course}
        href={href}
        line={line}
        ariaLabel={ariaLabel}
        testId="library-course-card"
        isOffline={isOffline}
        justAdded={justAdded}
        showBadgeSlot={true}
        onOpen={() => onOpen(course)}
      />
    </li>
  )
})

function resolveViewMode(
  location: string,
  hasAnyClasses: boolean,
  schools: ReadonlyMap<string, School>,
  classes: ReadonlyMap<string, ClassDoc>,
  useOverrideCourses: boolean,
): LibraryViewMode {
  const clean = (location.split('?')[0] ?? '/library').replace(/\/+$/, '') || '/library'

  if (useOverrideCourses) {
    return { kind: 'library' }
  }

  if (clean === '/library/all') {
    return { kind: 'library' }
  }

  if (clean.startsWith('/classes/')) {
    const id = decodeURIComponent(clean.slice('/classes/'.length))
    if (classes.has(id)) return { kind: 'class', classId: id }
    return hasAnyClasses ? { kind: 'classes' } : { kind: 'library' }
  }

  if (clean === '/classes') {
    return hasAnyClasses ? { kind: 'classes' } : { kind: 'library' }
  }

  if (clean.startsWith('/library/')) {
    const id = decodeURIComponent(clean.slice('/library/'.length))
    if (schools.has(id)) return { kind: 'school', schoolId: id }
  }

  return hasAnyClasses ? { kind: 'classes' } : { kind: 'library' }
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
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const reducedMotion = Boolean(useReducedMotion())

  const liveData = useLibraryCourses({ samples: samplesOverride })
  const [addClassOpen, setAddClassOpen] = useState(false)
  const [addClassSchoolId, setAddClassSchoolId] = useState<string | null>(null)
  const libraryData = useLibraryData({ samples: samplesOverride, loadDirectory: addClassOpen })

  const usingOverrides = coursesOverride !== undefined || statusOverride !== undefined
  const hasAnyClasses = !usingOverrides && shelfHasClasses(libraryData.shelf)

  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const [timedOut, setTimedOut] = useState(false)
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [hideFinished, setHideFinished] = useState<boolean>(readHideFinished)
  const [pastOpen, setPastOpen] = useState(false)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [addedAnnouncement, setAddedAnnouncement] = useState<string | null>(null)
  const [whoMadeDoc, setWhoMadeDoc] = useState<{ doc: ClassDoc; school: School | null } | null>(null)
  const [leaveTargetDoc, setLeaveTargetDoc] = useState<ClassDoc | null>(null)
  const [previewCourse, setPreviewCourse] = useState<{ id: string; card: CourseCard } | null>(null)

  const cardRefs = useRef<Map<string, HTMLAnchorElement>>(new Map())
  const lastSearchSeqRef = useRef<number>(0)

  const registerCardRef = useCallback((courseId: string, el: HTMLAnchorElement | null) => {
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

  const baseStatus: LibraryLoadStatus = statusOverride ?? liveData.status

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

  // Courses shown in Full Library: either explicit override, or combined shelf wall + site courses
  const courses = useMemo<LibraryCourse[]>(() => {
    if (coursesOverride) return coursesOverride
    if (libraryData.demo) {
      if (libraryData.demo.person === 'empty') return []
      const wallItems = wall(libraryData.shelf, libraryData.facts)
      const list: LibraryCourse[] = []
      const seen = new Set<string>()
      for (const item of wallItems) {
        const sc = libraryData.courses.get(item.courseId)
        if (!sc || seen.has(sc.id)) continue
        seen.add(sc.id)
        list.push(shelfCourseToLibraryCourse(sc))
      }
      return list
    }
    return liveData.courses
  }, [coursesOverride, libraryData.demo, libraryData.shelf, libraryData.facts, libraryData.courses, liveData.courses])

  // Active schools for the top bar 3D tabs (in the order added, deduplicated)
  const activeSchools = useMemo<School[]>(() => {
    if (!hasAnyClasses) return []
    const page = classesPage(libraryData.shelf, libraryData.facts)
    const ids: string[] = []
    const addId = (id: string | null | undefined) => {
      if (id && !ids.includes(id) && libraryData.schools.has(id)) ids.push(id)
    }
    for (const s of libraryData.shelf.schools) {
      if (s.gone === undefined) addId(s.id)
    }
    for (const group of page.schools) addId(group.school)
    for (const entry of page.pinned) addId(entry.school)
    return ids.map(id => libraryData.schools.get(id)!).filter(Boolean)
  }, [hasAnyClasses, libraryData.shelf, libraryData.facts, libraryData.schools])

  const viewMode = useMemo(
    () =>
      resolveViewMode(
        location,
        hasAnyClasses,
        libraryData.schools,
        libraryData.classes,
        usingOverrides,
      ),
    [location, hasAnyClasses, libraryData.schools, libraryData.classes, usingOverrides],
  )

  const handleSelectMode = useCallback(
    (next: LibraryViewMode) => {
      if (next.kind === 'classes') {
        onNavigate('/classes')
      } else if (next.kind === 'library') {
        onNavigate(hasAnyClasses ? '/library/all' : '/library')
      } else if (next.kind === 'school') {
        onNavigate(`/library/${encodeURIComponent(next.schoolId)}`)
      } else if (next.kind === 'class') {
        onNavigate(`/classes/${encodeURIComponent(next.classId)}`)
      }
    },
    [onNavigate, hasAnyClasses],
  )

  const toggleHideFinished = useCallback(() => {
    setHideFinished(prev => {
      const next = !prev
      saveHideFinished(next)
      return next
    })
  }, [])

  // Earned collector cards (accolades earned by finishing courses; never open lessons)
  const earnedCards = useMemo(() => {
    if (usingOverrides) return []
    const inputs = courses.map(c => ({
      id: c.id,
      name: c.name,
      subject: c.subject,
      hue: c.hue,
      finished: getCourseState(c) === 'finished',
    }))
    return buildEarnedCollectorCards(inputs, {
      includeDemoAccolades: Boolean(libraryData.demo && libraryData.demo.person !== 'empty'),
    })
  }, [usingOverrides, courses, libraryData.demo])

  const handleOpenCollection = useCallback(() => {
    onNavigate('/profile?section=collection')
  }, [onNavigate])

  const openAddClass = useCallback((schoolId: string | null = null) => {
    setAddClassSchoolId(schoolId)
    setAddClassOpen(true)
  }, [])

  // ---- Full Library filtering and sorting ----
  const totalCount = courses.length
  const showControls = effectiveStatus === 'ready' && totalCount >= 5
  const visibleStates = useMemo(() => getVisibleStripStates(courses), [courses])
  const availableSubjects = useMemo(() => getAvailableSubjects(courses), [courses])
  const showStrip = showControls && visibleStates.length > 1

  const activeSubject: string | null = useMemo(() => {
    if (!showControls) return null
    return parseSubjectFromSearch(searchString, availableSubjects)
  }, [showControls, searchString, availableSubjects])

  const activeState: LibraryStripState = useMemo(() => {
    if (!showStrip) return 'all'
    return parseStripStateFromSearch(searchString, visibleStates)
  }, [showStrip, searchString, visibleStates])

  const finishedCourseCount = useMemo(
    () => courses.filter(c => getCourseState(c) === 'finished').length,
    [courses],
  )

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
      () => setJustAddedId(null),
      reducedMotion ? 2000 : 1600,
    )

    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(clearTimer)
    }
  }, [pageVisible, addedParam, courses, effectiveStatus, reducedMotion])

  const effectiveOrder: LibraryOrder = showControls ? order : 'active'

  const filteredCourses = useMemo(() => {
    const base = filterAndOrderCourses(courses, {
      state: activeState,
      subject: showControls ? activeSubject : null,
      query: searchValue,
      order: effectiveOrder,
    })
    if (hideFinished && activeState !== 'finished') {
      return base.filter(c => getCourseState(c) !== 'finished')
    }
    return base
  }, [courses, activeState, showControls, activeSubject, searchValue, effectiveOrder, hideFinished])

  const allSearchMatchesCount = useMemo(() => {
    if (!searchValue.trim()) return totalCount
    return courses.filter(course => matchesSearch(course, searchValue)).length
  }, [courses, searchValue, totalCount])

  const handleSelectState = useCallback(
    (nextState: LibraryStripState) => {
      if (nextState === activeState) return
      logDebug('library', 'library.filter_changed', `Changed Library filter to ${nextState}.`, {
        from: activeState,
        to: nextState,
      })
      const basePath = hasAnyClasses ? '/library/all' : '/library'
      const qs = buildLibraryUrl({ state: nextState, subject: activeSubject }).split('?')[1] ?? ''
      setLocation(qs ? `${basePath}?${qs}` : `${basePath}?`)
    },
    [activeState, activeSubject, hasAnyClasses, setLocation],
  )

  const handleSelectSubject = useCallback(
    (nextSubject: string | null) => {
      if (nextSubject === activeSubject) return
      const basePath = hasAnyClasses ? '/library/all' : '/library'
      const qs = buildLibraryUrl({ state: activeState, subject: nextSubject }).split('?')[1] ?? ''
      setLocation(qs ? `${basePath}?${qs}` : `${basePath}?`)
    },
    [activeState, activeSubject, hasAnyClasses, setLocation],
  )

  const handleSelectOrder = useCallback((nextOrder: LibraryOrder) => {
    setOrder(nextOrder)
    saveOrder(nextOrder)
  }, [])

  const handleResetFilters = useCallback(() => {
    if (hideFinished) {
      setHideFinished(false)
      saveHideFinished(false)
    }
    if (activeState !== 'all' || activeSubject !== null) {
      const basePath = hasAnyClasses ? '/library/all' : '/library'
      setLocation(`${basePath}?`)
    }
  }, [hideFinished, activeState, activeSubject, hasAnyClasses, setLocation])

  const handleClearSearch = useCallback(() => {
    onSearchChange('')
  }, [onSearchChange])

  const openCourseById = useCallback(
    (courseId: string, fallbackCard?: CourseCard) => {
      const known = courses.find(c => c.id === courseId)
      if (known && isOffline && known.needsConnection) return
      const realMap = realCourses()
      if (realMap.has(courseId) || coursesOverride) {
        recordCourseOpened(courseId)
        logInfo('course', 'course.opened', `Opened course "${known?.name ?? fallbackCard?.name ?? courseId}".`, {
          courseId,
          source: 'library',
        })
        onNavigate(`/course/${encodeURIComponent(courseId)}`)
        return
      }
      // Demo-only school course without a local .syntax file: open the crisp interactive preview sheet
      if (fallbackCard) {
        setPreviewCourse({ id: courseId, card: fallbackCard })
        return
      }
      const fallbackReal =
        (known?.subject && REAL_FALLBACK_BY_SUBJECT[known.subject]) || 'sample-boolean-circuits'
      onNavigate(`/course/${encodeURIComponent(fallbackReal)}`)
    },
    [courses, isOffline, coursesOverride, onNavigate],
  )

  const handleOpenLibraryCourse = useCallback(
    (course: LibraryCourse) => {
      if (isOffline && course.needsConnection) return
      const cardRef = `course:${course.id}@1`
      const fallbackCard: CourseCard | undefined =
        libraryData.cardOf(cardRef) ??
        (libraryData.courses.get(course.id)?.placeholder
          ? {
              ref: `course:${course.id}@1`,
              name: course.name,
              subject: course.subject,
              colour: course.hue,
              picture: course.art,
              lessons: course.totalLessons,
              by: course.author || 'Syntax',
              updated: libraryData.today,
            }
          : undefined)
      openCourseById(course.id, fallbackCard)
    },
    [isOffline, libraryData, openCourseById],
  )

  const handleRetry = useCallback(() => {
    setTimedOut(false)
    liveData.retry()
  }, [liveData])

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = []
    if (activeState !== 'all') parts.push(STRIP_STATE_LABELS[activeState])
    if (showControls && activeSubject) parts.push(activeSubject)
    if (hideFinished && activeState !== 'finished') parts.push('Hide Finished')
    return parts.length > 0 ? parts.join(', ') : null
  }, [activeState, showControls, activeSubject, hideFinished])

  // Keyboard shortcuts from SearchField (Enter / ArrowDown)
  useEffect(() => {
    if (!searchActionSignal || searchActionSignal.seq === lastSearchSeqRef.current) return
    lastSearchSeqRef.current = searchActionSignal.seq
    if (effectiveStatus !== 'ready' || viewMode.kind !== 'library' || totalCount === 0) return

    if (searchActionSignal.kind === 'down') {
      const first = filteredCourses[0]
      if (first) cardRefs.current.get(first.id)?.focus()
      return
    }

    if (searchActionSignal.kind === 'enter') {
      const first = filteredCourses.find(c => !(isOffline && c.needsConnection))
      if (first) {
        handleOpenLibraryCourse(first)
        return
      }
      if (searchValue.trim()) {
        if (activeFilterLabel && allSearchMatchesCount > 0) {
          handleResetFilters()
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
    viewMode.kind,
    totalCount,
    filteredCourses,
    isOffline,
    handleOpenLibraryCourse,
    searchValue,
    activeFilterLabel,
    allSearchMatchesCount,
    handleResetFilters,
    handleClearSearch,
    onSearchAllOfSyntax,
  ])

  // ---- Class actions (Pin, Move to Past Classes, Leave, Toggle Assignment Done) ----
  const handleTogglePin = useCallback(
    (classId: string) => {
      const now = Date.now()
      const activePin = libraryData.shelf.pins.find(p => p.id === classId && p.gone === undefined)
      const nextPins = activePin
        ? libraryData.shelf.pins.map(p => (p.id === classId && p.gone === undefined ? { ...p, gone: now } : p))
        : [...libraryData.shelf.pins.filter(p => p.id !== classId), { id: classId, at: now }]
      libraryData.save({ ...libraryData.shelf, pins: nextPins })
    },
    [libraryData],
  )

  const handleTogglePast = useCallback(
    (classId: string, currentlyPast: boolean) => {
      const prevShelf = libraryData.shelf
      const now = Date.now()
      const nextClasses = prevShelf.classes.map(entry => {
        if (entry.id !== classId || entry.gone !== undefined) return entry
        if (currentlyPast) {
          const { past: _removed, ...rest } = entry
          return rest
        }
        return { ...entry, past: { at: now, why: 'you' as const } }
      })
      libraryData.save({ ...prevShelf, classes: nextClasses })
      const docName = libraryData.classes.get(classId)?.name ?? 'Class'
      notify(
        currentlyPast ? `${docName} moved back to Classes.` : `${docName} moved to Past Classes.`,
        {
          action: {
            label: 'Undo',
            onPress: () => libraryData.save(prevShelf),
          },
        },
      )
    },
    [libraryData],
  )

  const handleConfirmLeaveClass = useCallback(() => {
    if (!leaveTargetDoc) return
    const target = leaveTargetDoc
    setLeaveTargetDoc(null)
    const result = leaveClass(libraryData.shelf, target.id, libraryData.facts, Date.now())
    libraryData.save(result.shelf)
    notify(`Left ${target.name}. Your progress is kept.`)
    if (viewMode.kind === 'class' && viewMode.classId === target.id) {
      onNavigate('/classes')
    }
  }, [leaveTargetDoc, libraryData, viewMode, onNavigate])

  const handleToggleAssignmentDone = useCallback(
    (classId: string, workId: string, currentlyDone: boolean) => {
      const key = markKey(classId, workId)
      const nextMarks = {
        ...libraryData.shelf.marks,
        [key]: { done: !currentlyDone, at: Date.now() },
      }
      libraryData.save({ ...libraryData.shelf, marks: nextMarks })
    },
    [libraryData],
  )

  const joinedClassIds = useMemo(
    () =>
      new Set(
        libraryData.shelf.classes
          .filter(c => c.gone === undefined && c.past === undefined)
          .map(c => c.id),
      ),
    [libraryData.shelf.classes],
  )

  const handleSaveSchoolClasses = useCallback(
    (school: School, selectedClassIds: string[]) => {
      libraryData.saveSchoolSelection(school, selectedClassIds)
      if (selectedClassIds.length > 0) {
        notify(`Saved ${selectedClassIds.length} ${selectedClassIds.length === 1 ? 'class' : 'classes'} from ${school.name}.`)
        onNavigate('/classes')
      } else {
        notify(`Updated classes for ${school.name}.`)
      }
    },
    [libraryData, onNavigate],
  )

  // ---- Classes View derived data ----
  const classesStructure = useMemo(() => {
    if (!hasAnyClasses) return null
    return classesPage(libraryData.shelf, libraryData.facts)
  }, [hasAnyClasses, libraryData.shelf, libraryData.facts])

  const otherCourseItems = useMemo(() => {
    if (!hasAnyClasses) return []
    const wallCards = wall(libraryData.shelf, libraryData.facts)
    const others = otherCourses(wallCards)
    const list: LibraryCourse[] = []
    for (const item of others) {
      const sc = libraryData.courses.get(item.courseId)
      if (!sc) continue
      const lc = shelfCourseToLibraryCourse(sc)
      if (hideFinished && getCourseState(lc) === 'finished') continue
      if (searchValue.trim() && !matchesSearch(lc, searchValue)) continue
      list.push(lc)
    }
    return list
  }, [hasAnyClasses, libraryData.shelf, libraryData.facts, libraryData.courses, hideFinished, searchValue])

  const filterClassEntry = useCallback(
    (classId: string) => {
      const q = searchValue.trim().toLowerCase()
      if (!q) return true
      const doc = libraryData.classes.get(classId)
      if (!doc) return false
      const entry = libraryData.shelf.classes.find(c => c.id === classId && c.gone === undefined)
      const schoolName = entry?.school ? (libraryData.schools.get(entry.school)?.name ?? '') : ''
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.subject.toLowerCase().includes(q) ||
        (doc.teacher?.toLowerCase().includes(q) ?? false) ||
        schoolName.toLowerCase().includes(q)
      )
    },
    [searchValue, libraryData.classes, libraryData.schools, libraryData.shelf.classes],
  )

  const isEmpty = effectiveStatus === 'ready' && totalCount === 0 && !hasAnyClasses
  const isFailed = effectiveStatus === 'failed'
  const isLoading = effectiveStatus === 'loading'
  const hideHeaderActions = isEmpty || isFailed
  const lastKnownCount = useMemo(() => readLastKnownCourseCount(), [])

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

  const motionKey =
    viewMode.kind === 'school'
      ? `school:${viewMode.schoolId}`
      : viewMode.kind === 'class'
        ? `class:${viewMode.classId}`
        : viewMode.kind

  const renderClassTile = (entry: { id: string; school: string | null; release: number; addedAt: number; past?: { at: number; why: 'year' | 'you' } }, pinned: boolean, past: boolean) => {
    const doc = libraryData.classes.get(entry.id)
    if (!doc) return null
    const school = entry.school ? (libraryData.schools.get(entry.school) ?? null) : null
    const standing = standingOf(doc, school ?? undefined, libraryData.facts)
    const line = past
      ? 'Past Class'
      : liveLineWords(
          liveLine(doc, entry, libraryData.shelf, libraryData.facts, libraryData.cardOf),
          libraryData.today,
        )

    return (
      <li key={doc.id} className="sx-class-grid-item">
        <ClassTile
          doc={doc}
          school={school}
          standing={standing}
          liveLine={line}
          pinned={pinned}
          past={past}
          href={`#/classes/${encodeURIComponent(doc.id)}`}
          onOpen={() => handleSelectMode({ kind: 'class', classId: doc.id })}
          onTogglePin={() => handleTogglePin(doc.id)}
          onWhoMadeThis={() => setWhoMadeDoc({ doc, school })}
          onTogglePast={() => handleTogglePast(doc.id, past)}
          onLeaveClass={() => setLeaveTargetDoc(doc)}
        />
      </li>
    )
  }

  return (
    <section className="sx-lib-page" data-testid="page-library">
      <LibraryTopBar
        mode={viewMode}
        hasClasses={hasAnyClasses}
        schools={activeSchools}
        earnedCardCount={earnedCards.length}
        hideHeaderActions={hideHeaderActions}
        onSelectMode={handleSelectMode}
        onAddClass={() => openAddClass(null)}
        onAddCourse={() => onNavigate('/add')}
        onOpenCollection={handleOpenCollection}
      />

      {addedAnnouncement && (
        <span className="sx-sr-only" role="status" aria-live="polite">
          {addedAnnouncement}
        </span>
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
          <EmptyLibraryState
            onAddCourse={() => onNavigate('/add')}
            onAddClass={() => openAddClass(null)}
          />
        )
      ) : (
        <div
          key={motionKey}
          className="sx-lib-stage"
          data-view-mode={viewMode.kind}
        >
            {viewMode.kind === 'classes' && classesStructure ? (
              <div className="sx-classes-view" data-testid="library-classes-view">
                {earnedCards.length > 0 && !searchValue.trim() && (
                  <EarnedCardsCarousel
                    cards={earnedCards}
                    onOpenCollection={handleOpenCollection}
                  />
                )}

                {classesStructure.pinned.length === 0 &&
                  classesStructure.schools.length === 0 &&
                  classesStructure.madeByYou.length === 0 &&
                  classesStructure.past.length > 0 && (
                    <div className="sx-lib-empty-panel" data-testid="school-year-over">
                      <Sparkles size={24} strokeWidth={2} aria-hidden="true" />
                      <h3>Your School Year Is Over</h3>
                      <p>
                        Last year&apos;s classes moved to Past Classes below. Pick your classes for the new year whenever you&apos;re ready.
                      </p>
                      <div className="sx-lib-empty-actions">
                        <Key
                          size="small"
                          width="words"
                          tone="ink"
                          onClick={() => openAddClass(null)}
                        >
                          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                          <span>Add Next Year&apos;s Classes</span>
                        </Key>
                      </div>
                    </div>
                  )}

                {classesStructure.pinned.filter(e => filterClassEntry(e.id)).length > 0 && (
                  <section className="sx-classes-group" aria-label="Pinned Classes">
                    <div className="sx-classes-group-head">
                      <h2 className="sx-classes-group-title">
                        <Pin size={16} strokeWidth={2.3} aria-hidden="true" />
                        <span>Pinned</span>
                      </h2>
                    </div>
                    <ul className="sx-class-grid" role="list">
                      {classesStructure.pinned
                        .filter(e => filterClassEntry(e.id))
                        .map(entry => renderClassTile(entry, true, false))}
                    </ul>
                  </section>
                )}

                {classesStructure.schools.map(group => {
                  const school = libraryData.schools.get(group.school)
                  const matching = group.classes.filter(e => filterClassEntry(e.id))
                  if (matching.length === 0) return null
                  return (
                    <section
                      key={group.school}
                      className="sx-classes-group"
                      aria-label={school?.name ?? 'School Classes'}
                      data-testid={`classes-school-group-${group.school}`}
                    >
                      <div className="sx-classes-group-head">
                        <h2 className="sx-classes-group-title">
                          {school && (
                            <span className="sx-classes-group-crest" aria-hidden="true">
                              <SchoolCrest mark={school.mark} size={17} />
                            </span>
                          )}
                          <span>{school?.name ?? 'School'}</span>
                        </h2>
                        {school && (
                          <button
                            type="button"
                            className="sx-lib-3d-tab is-compact"
                            data-testid={`open-school-library-${school.id}`}
                            onClick={() => handleSelectMode({ kind: 'school', schoolId: school.id })}
                          >
                            <span className="sx-lib-3d-tab-face">
                              <span>See School Library</span>
                              <ArrowRight size={14} strokeWidth={2.3} aria-hidden="true" />
                            </span>
                          </button>
                        )}
                      </div>
                      <ul className="sx-class-grid" role="list">
                        {matching.map(entry => renderClassTile(entry, false, false))}
                      </ul>
                    </section>
                  )
                })}

                {classesStructure.madeByYou.filter(e => filterClassEntry(e.id)).length > 0 && (
                  <section className="sx-classes-group" aria-label="Made by You">
                    <div className="sx-classes-group-head">
                      <h2 className="sx-classes-group-title">Made by You</h2>
                    </div>
                    <ul className="sx-class-grid" role="list">
                      {classesStructure.madeByYou
                        .filter(e => filterClassEntry(e.id))
                        .map(entry => renderClassTile(entry, false, false))}
                    </ul>
                  </section>
                )}

                {otherCourseItems.length > 0 && (
                  <section className="sx-classes-group" aria-label="Other Courses">
                    <div className="sx-classes-group-head">
                      <h2 className="sx-classes-group-title">Other Courses</h2>
                    </div>
                    <ul className="sx-lib-tile-grid" role="list">
                      {otherCourseItems.map(course => (
                        <LibraryTileItem
                          key={course.id}
                          course={course}
                          isOffline={isOffline}
                          justAdded={justAddedId === course.id}
                          onOpen={handleOpenLibraryCourse}
                          registerCardRef={registerCardRef}
                        />
                      ))}
                    </ul>
                  </section>
                )}

                {classesStructure.past.filter(e => filterClassEntry(e.id)).length > 0 && (
                  <section className="sx-past-classes" aria-label="Past Classes" data-testid="past-classes-section">
                    <button
                      type="button"
                      className="sx-past-fold-btn"
                      aria-expanded={pastOpen}
                      data-testid="past-classes-toggle"
                      onClick={() => setPastOpen(o => !o)}
                    >
                      <span className="sx-past-fold-face">
                        <History size={17} strokeWidth={2.2} aria-hidden="true" />
                        <span className="sx-past-fold-title">Past Classes</span>
                        <span className="sx-past-fold-sub">Previous school year · Still open to review</span>
                        <ChevronDown
                          size={18}
                          strokeWidth={2.3}
                          className={`sx-past-fold-chev${pastOpen ? ' is-open' : ''}`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    {pastOpen && (
                      <ul className="sx-class-grid sx-past-grid" role="list" data-testid="past-classes-grid">
                        {classesStructure.past
                          .filter(e => filterClassEntry(e.id))
                          .map(entry => renderClassTile(entry, false, true))}
                      </ul>
                    )}
                  </section>
                )}
              </div>
            ) : viewMode.kind === 'school' && libraryData.schools.has(viewMode.schoolId) ? (
              <SchoolLibraryView
                school={libraryData.schools.get(viewMode.schoolId)!}
                facts={libraryData.facts}
                courses={libraryData.courses}
                classes={libraryData.classes}
                cardOf={libraryData.cardOf}
                searchQuery={searchValue}
                hideFinished={hideFinished}
                onToggleHideFinished={toggleHideFinished}
                onOpenCourse={openCourseById}
                onAddClassesForSchool={schoolId => openAddClass(schoolId)}
              />
            ) : viewMode.kind === 'class' && libraryData.classes.has(viewMode.classId) ? (
              (() => {
                const doc = libraryData.classes.get(viewMode.classId)!
                const entry = libraryData.shelf.classes.find(c => c.id === doc.id)
                const school = entry?.school ? (libraryData.schools.get(entry.school) ?? null) : null
                return (
                  <ClassDetailView
                    doc={doc}
                    school={school}
                    shelf={libraryData.shelf}
                    facts={libraryData.facts}
                    courses={libraryData.courses}
                    cardOf={libraryData.cardOf}
                    hideFinished={hideFinished}
                    onToggleHideFinished={toggleHideFinished}
                    onBack={() => handleSelectMode({ kind: 'classes' })}
                    onOpenCourse={openCourseById}
                    onToggleAssignmentDone={handleToggleAssignmentDone}
                    onWhoMadeThis={() => setWhoMadeDoc({ doc, school })}
                  />
                )
              })()
            ) : (
              <div className="sx-full-library-view" data-testid="library-full-view">
                {!hasAnyClasses && earnedCards.length > 0 && !searchValue.trim() && (
                  <EarnedCardsCarousel
                    cards={earnedCards}
                    onOpenCollection={handleOpenCollection}
                  />
                )}

                {totalCount > 0 && (showControls || finishedCourseCount > 0) && (
                  <div className="sx-lib-controls-3d" data-testid="library-controls-row">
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
                        <div
                          className="sx-lib-filter-pills"
                          role="tablist"
                          aria-label="Course Progress"
                          data-testid="library-strip"
                        >
                          {visibleStates.map(state => {
                            const selected = state === activeState
                            return (
                              <button
                                key={state}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                className={`sx-lib-3d-tab is-compact${selected ? ' is-active' : ''}`}
                                data-testid={`library-strip-${state}`}
                                onClick={() => handleSelectState(state)}
                              >
                                <span className="sx-lib-3d-tab-face">
                                  {STRIP_STATE_LABELS[state]}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </Part>
                    )}

                    <div className="sx-lib-right-controls">
                      {finishedCourseCount > 0 && activeState !== 'finished' && (
                        <button
                          type="button"
                          className={`sx-lib-3d-tab is-compact${hideFinished ? ' is-active' : ''}`}
                          aria-pressed={hideFinished}
                          data-testid="library-hide-finished"
                          onClick={toggleHideFinished}
                        >
                          <span className="sx-lib-3d-tab-face">
                            {hideFinished ? (
                              <Eye size={15} strokeWidth={2.2} aria-hidden="true" />
                            ) : (
                              <EyeOff size={15} strokeWidth={2.2} aria-hidden="true" />
                            )}
                            <span>{hideFinished ? 'Show Finished' : 'Hide Finished'}</span>
                          </span>
                        </button>
                      )}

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
                  </div>
                )}

                {filteredCourses.length === 0 ? (
                  <NothingFoundState
                    query={searchValue}
                    filterLabel={activeFilterLabel}
                    otherMatchCount={allSearchMatchesCount}
                    isOffline={isOffline}
                    onSearchAllOfSyntax={onSearchAllOfSyntax}
                    onShowAllMatches={handleResetFilters}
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
                      <ul
                        className="sx-lib-tile-grid"
                        role="list"
                        aria-label={`Your Courses, ${filteredCourses.length} ${
                          filteredCourses.length === 1 ? 'item' : 'items'
                        }`}
                        data-testid="library-grid"
                      >
                        {filteredCourses.map(course => (
                          <LibraryTileItem
                            key={course.id}
                            course={course}
                            isOffline={isOffline}
                            justAdded={justAddedId === course.id}
                            onOpen={handleOpenLibraryCourse}
                            registerCardRef={registerCardRef}
                          />
                        ))}
                        {searchValue.trim().length === 0 && (
                          <li className="sx-lib-tile-item">
                            <PlusTile
                              name="Make Your Own Course"
                              line="With the AI you already use"
                              href="#/create"
                              testId="library-make-course"
                              onOpen={() => {
                                logInfo('library', 'library.make_course', 'Opened Create from the end of the Library.', {})
                                openCreate('library-end')
                              }}
                            />
                          </li>
                        )}
                      </ul>
                    </Part>

                    {searchValue.trim().length > 0 && (
                      <div className="sx-lib-search-more-wrap">
                        <Key
                          size="small"
                          width="words"
                          tone="quiet"
                          data-testid="library-search-all"
                          onClick={onSearchAllOfSyntax}
                        >
                          Search All of Syntax
                        </Key>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
        </div>
      )}

      {libraryData.demo && !usingOverrides && (
        <aside className="sx-lib-demo-bar" aria-label="Demo Account Switcher" data-testid="library-demo-switcher">
          <span className="sx-lib-demo-label">Demo View</span>
          <div className="sx-lib-demo-buttons">
            {libraryData.demo.people.map(item => (
              <button
                key={item.id}
                type="button"
                className={`sx-lib-3d-tab is-compact${libraryData.demo?.person === item.id ? ' is-active' : ''}`}
                aria-pressed={libraryData.demo?.person === item.id}
                data-testid={`demo-person-${item.id}`}
                onClick={() => {
                  chooseDemoPerson(item.id)
                  onNavigate('/library')
                }}
              >
                <span className="sx-lib-3d-tab-face">{item.who}</span>
              </button>
            ))}
          </div>
        </aside>
      )}

      <AddClassSheet
        open={addClassOpen}
        initialSchoolId={addClassSchoolId}
        today={libraryData.today}
        schools={libraryData.directorySchools}
        classes={libraryData.directoryClasses}
        joinedClassIds={joinedClassIds}
        onClose={() => setAddClassOpen(false)}
        onSaveClasses={handleSaveSchoolClasses}
      />

      <Dialog
        open={whoMadeDoc !== null}
        onClose={() => setWhoMadeDoc(null)}
        title={whoMadeDoc ? `About ${whoMadeDoc.doc.name}` : 'About Class'}
        testId="who-made-this-dialog"
      >
        {whoMadeDoc && (
          <div className="sx-who-body">
            {(() => {
              const standing = standingOf(
                whoMadeDoc.doc,
                whoMadeDoc.school ?? undefined,
                libraryData.facts,
              )
              return (
                <>
                  <p className="sx-who-copy">
                    {standing.kind === 'official'
                      ? `${standing.by} verified this class and its materials.`
                      : `${whoMadeDoc.doc.teacher ?? 'The teacher'} and ${whoMadeDoc.school?.name ?? 'the school'} have not verified this class. ${standing.kind === 'community' && standing.maker ? standing.maker : 'A community maker'} created it to follow along with the class.`}
                  </p>
                  <dl className="sx-who-facts">
                    <div>
                      <dt>Teacher</dt>
                      <dd>{whoMadeDoc.doc.teacher ?? 'Not Listed'}</dd>
                    </div>
                    <div>
                      <dt>School</dt>
                      <dd>{whoMadeDoc.school?.name ?? 'Independent'}</dd>
                    </div>
                    <div>
                      <dt>Maker</dt>
                      <dd>
                        {standing.kind === 'official'
                          ? standing.by
                          : standing.kind === 'community' && standing.maker
                            ? standing.maker
                            : 'Community'}
                      </dd>
                    </div>
                  </dl>
                  <div className="sx-who-actions">
                    <Key size="small" width="words" tone="ink" onClick={() => setWhoMadeDoc(null)}>
                      Done
                    </Key>
                  </div>
                </>
              )
            })()}
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={leaveTargetDoc !== null}
        title={leaveTargetDoc ? `Leave ${leaveTargetDoc.name}?` : 'Leave Class?'}
        body="Any courses you started or finished will stay in your Library, and your progress is never lost."
        confirmLabel="Leave Class"
        confirmTone="danger"
        onConfirm={handleConfirmLeaveClass}
        onCancel={() => setLeaveTargetDoc(null)}
        testId="leave-class-dialog"
      />

      <Dialog
        open={previewCourse !== null}
        onClose={() => setPreviewCourse(null)}
        title={previewCourse?.card.name ?? 'Course'}
        testId="school-course-preview-dialog"
      >
        {previewCourse && (
          <div className="sx-who-body">
            <p className="sx-who-copy">
              {previewCourse.card.subject ? `${previewCourse.card.subject} · ` : ''}
              {previewCourse.card.lessons}{' '}
              {previewCourse.card.lessons === 1 ? 'Lesson' : 'Lessons'} · By{' '}
              {previewCourse.card.by || 'Syntax'}
            </p>
            <p className="sx-who-copy">
              This placeholder school course is part of the demo catalogue. Open a live interactive Syntax course in this subject to try the full lesson player right away.
            </p>
            <div className="sx-who-actions">
              <Key
                size="small"
                width="words"
                tone="ink"
                data-testid="school-course-open-live"
                onClick={() => {
                  const subj = previewCourse.card.subject ?? ''
                  const target = REAL_FALLBACK_BY_SUBJECT[subj] ?? 'sample-boolean-circuits'
                  setPreviewCourse(null)
                  onNavigate(`/course/${encodeURIComponent(target)}`)
                }}
              >
                Open Live Lesson
              </Key>
              <Key
                size="small"
                width="words"
                tone="quiet"
                onClick={() => setPreviewCourse(null)}
              >
                Close
              </Key>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}
