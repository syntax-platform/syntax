import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { GalleryHorizontalEnd, Plus, School as SchoolIcon } from 'lucide-react'
import { useSearch } from 'wouter'
import { openCreate } from '../create/createSheetState'
import { logDebug, logInfo, logWarn } from '../core/log'
import { Part } from '../slots/Part'
import { CourseCover } from '../components/CourseCover'
import { CourseObject, hasCourseObject } from '../course/pictures'
import { CourseGround, LessonSteps, courseColorVars } from '../home/HomeDecor'
import { Key, PressFace, PressName } from '../ui/key'
import { readLastKnownCourseCount, recordCourseOpened, useLibraryCourses, type LibraryLoadStatus } from './libraryData'
import {
  formatCardAriaLabel,
  formatLessonProgressLine,
  getCourseState,
  matchesSearch,
  parseAddedCourseFromSearch,
  type LibraryCourse,
} from './libraryModel'
import { FailedLibraryState, LibraryLoadingSkeleton, NothingFoundState } from './LibraryStates'
import { AddSchoolDialog } from './AddSchoolDialog'
import { EarnedCardFan } from './EarnedCards'
import { findSchoolFromCodeOrLink, schoolById, useJoinedSchools, type School, type SchoolClass } from './schools'
import '../home/home.css'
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
const HIDE_FINISHED_KEY = 'syntax.library.hide-finished.v1'
const VIEW_KEY = 'syntax.library.view.v1'

type LibraryView = 'classes' | 'library'

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // A private window may refuse; the choice still holds until the page closes.
  }
}

function plainClick(event: MouseEvent): boolean {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

interface CourseTileProps {
  course: LibraryCourse
  isOffline: boolean
  justAdded?: boolean
  onOpen: (course: LibraryCourse) => void
  registerRef?: (courseId: string, el: HTMLElement | null) => void
}

/** One course: the same raised tile as Home, opening the course. */
const CourseTile = memo(function CourseTile({ course, isOffline, justAdded, onOpen, registerRef }: CourseTileProps) {
  const unavailable = isOffline && Boolean(course.needsConnection)
  const state = getCourseState(course)
  const meta = unavailable
    ? 'Needs a Connection'
    : course.disabled
      ? 'Turned Off'
      : state === 'finished'
        ? 'Finished'
        : state === 'in-progress'
          ? formatLessonProgressLine(course.completedLessons, course.totalLessons)
          : course.subject ?? 'Not Started'
  return (
    <li className="sx-lib-grid-item">
      <PressFace
        ref={el => registerRef?.(course.id, el)}
        href={unavailable ? undefined : `#/course/${encodeURIComponent(course.id)}`}
        className={`sx-home-up sx-lib-tile${justAdded ? ' is-just-added' : ''}`}
        style={courseColorVars(course.hue)}
        aria-label={formatCardAriaLabel(course, isOffline)}
        aria-disabled={unavailable || undefined}
        tabIndex={unavailable ? -1 : undefined}
        data-course-id={course.id}
        data-testid="library-course-card"
        onClick={event => {
          if (unavailable) {
            event.preventDefault()
            return
          }
          if (!plainClick(event)) return
          event.preventDefault()
          onOpen(course)
        }}
      >
        <span className="sx-home-up-art">
          {hasCourseObject(course.id) ? (
            <>
              <CourseGround courseId={course.id} />
              <CourseObject courseId={course.id} className="sx-home-up-object" />
            </>
          ) : (
            <CourseCover course={course} isOffline={isOffline} size="card" showBadgeSlot={false} showProgressLine={false} />
          )}
        </span>
        <span className="sx-home-up-words">
          <span className="sx-course-card-name"><PressName>{course.name}</PressName></span>
          <span className="sx-course-card-meta">{meta}</span>
          {state === 'in-progress' && <LessonSteps total={course.totalLessons} done={course.completedLessons} />}
        </span>
      </PressFace>
    </li>
  )
})

/** A quiet raised tile in the page's colours, for adding. */
function AddTile({ label, line, icon, onPress, testId, href }: { label: string; line: string; icon: 'course' | 'class'; onPress: () => void; testId: string; href: string }) {
  return (
    <li className="sx-lib-grid-item">
      <PressFace
        href={href}
        className="sx-home-up sx-home-up-add sx-lib-tile"
        data-testid={testId}
        onClick={event => {
          if (!plainClick(event)) return
          event.preventDefault()
          onPress()
        }}
      >
        <span className="sx-home-up-art">
          {icon === 'class' ? <SchoolIcon size={22} strokeWidth={2.25} aria-hidden="true" /> : <Plus size={24} strokeWidth={2.25} aria-hidden="true" />}
        </span>
        <span className="sx-home-up-words">
          <span className="sx-course-card-name"><PressName>{label}</PressName></span>
          <span className="sx-course-card-meta">{line}</span>
        </span>
      </PressFace>
    </li>
  )
}

/** A class: a raised tile in the class's colour. Pressing it shows that class alone. */
function ClassTile({ schoolClass, school, chosen, onPress }: { schoolClass: SchoolClass; school: School; chosen: boolean; onPress: () => void }) {
  return (
    <li className="sx-lib-grid-item">
      <PressFace
        href={`#/library?class=${schoolClass.id}`}
        className={`sx-home-up sx-lib-class-tile${chosen ? ' is-chosen' : ''}`}
        style={courseColorVars(schoolClass.hue)}
        aria-pressed={chosen}
        aria-label={`${schoolClass.name}, ${schoolClass.teacher}, ${school.name}${chosen ? ', showing this class only' : ''}`}
        data-testid="library-class-tile"
        onClick={event => {
          if (!plainClick(event)) return
          event.preventDefault()
          onPress()
        }}
      >
        <span className="sx-home-up-art sx-lib-class-art" aria-hidden="true">
          <span className="sx-lib-class-initial">{schoolClass.name.replace(/[^A-Za-z]/g, '').slice(0, 1)}</span>
        </span>
        <span className="sx-home-up-words">
          <span className="sx-course-card-name"><PressName>{schoolClass.name}</PressName></span>
          <span className="sx-course-card-meta">{schoolClass.teacher}</span>
        </span>
      </PressFace>
    </li>
  )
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
  const searchString = useSearch()
  const reducedMotion = useReducedMotion() ?? false

  const liveData = useLibraryCourses({ samples: samplesOverride })
  const courses = coursesOverride ?? liveData.courses
  const baseStatus: LibraryLoadStatus = statusOverride ?? liveData.status
  const joined = useJoinedSchools()

  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const [timedOut, setTimedOut] = useState(false)
  const [hideFinished, setHideFinished] = useState(() => readStored(HIDE_FINISHED_KEY) === '1')
  const [view, setView] = useState<LibraryView>(() => (readStored(VIEW_KEY) === 'library' ? 'library' : 'classes'))
  const [schoolTab, setSchoolTab] = useState<string>('all')
  const [chosenClass, setChosenClass] = useState<string | null>(null)
  const [pastOpen, setPastOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [addSchool, setAddSchool] = useState<School | null>(null)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map())
  const lastSearchSeqRef = useRef(0)

  const registerRef = useCallback((courseId: string, el: HTMLElement | null) => {
    if (el) cardRefs.current.set(courseId, el)
    else cardRefs.current.delete(courseId)
  }, [])

  const isOffline = isOfflineOverride !== undefined ? isOfflineOverride : liveData.previewOffline || browserOffline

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

  const status: LibraryLoadStatus = baseStatus === 'loading' && timedOut ? 'failed' : baseStatus

  // A link from a school (#/library?join=CODE) opens the school's classes, ready to tick.
  useEffect(() => {
    const params = new URLSearchParams(searchString)
    const join = params.get('join')
    if (!join) return
    const school = findSchoolFromCodeOrLink(join)
    logInfo('library', 'library.join_link_opened', 'Opened a link to join a school.', { found: Boolean(school) })
    setAddSchool(school)
    setAddOpen(true)
  }, [searchString])

  // A course just added (?added=<id>) is shown in the full Library and marked once.
  const addedParam = useMemo(() => parseAddedCourseFromSearch(searchString), [searchString])
  useEffect(() => {
    if (!addedParam || status !== 'ready' || !courses.some(c => c.id === addedParam)) return
    setView('library')
    setJustAddedId(addedParam)
    const scroll = window.setTimeout(() => {
      cardRefs.current.get(addedParam)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
    }, 400)
    const clear = window.setTimeout(() => setJustAddedId(null), 1800)
    return () => {
      window.clearTimeout(scroll)
      window.clearTimeout(clear)
    }
  }, [addedParam, courses, status, reducedMotion])

  // Every class kept, with its school and its courses.
  const knownById = useMemo(() => {
    const map = new Map<string, LibraryCourse>()
    for (const c of liveData.known) map.set(c.id, c)
    for (const c of courses) map.set(c.id, c)
    return map
  }, [liveData.known, courses])

  const keptClasses = useMemo(() => {
    const all: Array<{ school: School; schoolClass: SchoolClass; courses: LibraryCourse[] }> = []
    for (const entry of joined) {
      const school = schoolById(entry.schoolId)
      if (!school) continue
      for (const schoolClass of school.classes) {
        if (!entry.classIds.includes(schoolClass.id)) continue
        let classCourses = schoolClass.courseIds.map(id => knownById.get(id)).filter((c): c is LibraryCourse => Boolean(c))
        if (classCourses.length === 0) {
          classCourses = [...knownById.values()].filter(c => c.subject === schoolClass.subject).slice(0, 3)
        }
        all.push({ school, schoolClass, courses: classCourses })
      }
    }
    return all
  }, [joined, knownById])

  const joinedSchools = useMemo(
    () => joined.map(entry => schoolById(entry.schoolId)).filter((s): s is School => Boolean(s)),
    [joined],
  )
  const hasClasses = keptClasses.length > 0
  const activeView: LibraryView = hasClasses ? view : 'library'
  const activeSchool = joinedSchools.some(s => s.id === schoolTab) ? schoolTab : 'all'

  const query = searchValue.trim()
  const showCourse = useCallback(
    (course: LibraryCourse) =>
      (!hideFinished || getCourseState(course) !== 'finished') && (!query || matchesSearch(course, query)),
    [hideFinished, query],
  )

  const libraryCourses = useMemo(() => {
    const order = (c: LibraryCourse) => {
      const s = getCourseState(c)
      return s === 'in-progress' ? 0 : s === 'not-started' ? 1 : 2
    }
    return courses
      .filter(showCourse)
      .sort((a, b) => order(a) - order(b) || (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt))
  }, [courses, showCourse])

  const earned = useMemo(
    () => courses.filter(c => getCourseState(c) === 'finished').sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0)),
    [courses],
  )

  const visibleClasses = useMemo(
    () =>
      keptClasses
        .filter(k => activeSchool === 'all' || k.school.id === activeSchool)
        .filter(k => !chosenClass || k.schoolClass.id === chosenClass),
    [keptClasses, activeSchool, chosenClass],
  )
  const currentClasses = visibleClasses.filter(k => !k.schoolClass.past)
  const pastClasses = visibleClasses.filter(k => k.schoolClass.past)

  const openCourse = useCallback(
    (course: LibraryCourse) => {
      if (isOffline && course.needsConnection) return
      recordCourseOpened(course.id)
      logInfo('course', 'course.opened', `Opened course "${course.name}".`, {
        courseId: course.id,
        source: 'library',
        state: getCourseState(course),
      })
      onNavigate(`/course/${encodeURIComponent(course.id)}`)
    },
    [isOffline, onNavigate],
  )

  const switchView = (next: LibraryView) => {
    if (next === activeView) return
    logDebug('library', 'library.view_changed', `Switched the Library to ${next}.`, { from: activeView, to: next })
    setView(next)
    writeStored(VIEW_KEY, next)
  }

  const pickSchool = (id: string) => {
    setChosenClass(null)
    setSchoolTab(id)
    switchView('classes')
  }

  const toggleHideFinished = () => {
    setHideFinished(prev => {
      writeStored(HIDE_FINISHED_KEY, prev ? '0' : '1')
      return !prev
    })
  }

  const openAddClass = () => {
    setAddSchool(null)
    setAddOpen(true)
  }
  const openAddCourse = () => onNavigate('/add')

  // Enter and Down from the search field act on the first course shown.
  useEffect(() => {
    if (!searchActionSignal || searchActionSignal.seq === lastSearchSeqRef.current) return
    lastSearchSeqRef.current = searchActionSignal.seq
    if (status !== 'ready') return
    const first =
      activeView === 'library'
        ? libraryCourses[0]
        : currentClasses.flatMap(k => k.courses).find(showCourse)
    if (searchActionSignal.kind === 'down') {
      if (first) cardRefs.current.get(first.id)?.focus()
      return
    }
    if (first) openCourse(first)
    else if (query) onSearchAllOfSyntax()
  }, [searchActionSignal, status, activeView, libraryCourses, currentClasses, showCourse, openCourse, query, onSearchAllOfSyntax])

  const isEmpty = status === 'ready' && courses.length === 0 && !hasClasses
  const direction = activeView === 'library' ? 1 : -1
  const swap = {
    initial: { opacity: 0, x: reducedMotion ? 0 : 28 * direction },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reducedMotion ? 0 : -28 * direction },
    transition: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] as const },
  }

  const renderClassGroup = (group: typeof keptClasses) =>
    group.map(({ school, schoolClass, courses: classCourses }) => {
      const shown = classCourses.filter(showCourse)
      if (query && shown.length === 0) return null
      return (
        <section
          key={schoolClass.id}
          className="sx-lib-class"
          aria-label={`${schoolClass.name}, ${school.name}`}
          style={courseColorVars(schoolClass.hue) as CSSProperties}
        >
          <ul className="sx-lib-grid" role="list">
            <ClassTile
              schoolClass={schoolClass}
              school={school}
              chosen={chosenClass === schoolClass.id}
              onPress={() => setChosenClass(prev => (prev === schoolClass.id ? null : schoolClass.id))}
            />
            {shown.map(course => (
              <CourseTile key={course.id} course={course} isOffline={isOffline} onOpen={openCourse} registerRef={registerRef} />
            ))}
            {shown.length === 0 && (
              <li className="sx-lib-grid-item sx-lib-class-note">
                {hideFinished && classCourses.length > 0 ? 'Every course here is finished.' : 'Nothing here yet. Your teacher adds the courses.'}
              </li>
            )}
          </ul>
        </section>
      )
    })

  return (
    <section className="sx-lib-page" data-testid="page-library">
      <div className="sx-lib-title-row">
        <h1 className="sx-lib-title">Library</h1>
        <div className="sx-lib-title-actions">
          {earned.length > 0 && (
            <Key
              tone="quiet"
              size="small"
              width="words"
              href="#/profile?show=cards"
              className="sx-lib-icon-key"
              aria-label="Your Cards"
              title="Your Cards"
              data-testid="library-cards-link"
              onClick={event => {
                if (!plainClick(event)) return
                event.preventDefault()
                onNavigate('/profile?show=cards')
              }}
            >
              <GalleryHorizontalEnd aria-hidden="true" />
            </Key>
          )}
          {!isEmpty && status === 'ready' && (
            <>
              <Key tone="quiet" size="small" width="words" onClick={openAddClass} data-testid="library-add-class">
                <SchoolIcon aria-hidden="true" />
                <span>Add a Class</span>
              </Key>
              <Part id="library.add-button@1" model={{ onNavigate }}>
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  href="#/add"
                  data-testid="library-add-course"
                  onClick={event => {
                    if (!plainClick(event)) return
                    event.preventDefault()
                    openAddCourse()
                  }}
                >
                  <Plus aria-hidden="true" />
                  <span>Add a Course</span>
                </Key>
              </Part>
            </>
          )}
        </div>
      </div>

      {status === 'ready' && !isEmpty && (
        <div className="sx-lib-bar" data-testid="library-bar">
          {hasClasses && (
            <div className="sx-lib-tabs" role="tablist" aria-label="Schools">
              <Key
                role="tab"
                aria-selected={activeView === 'classes' && activeSchool === 'all'}
                tone={activeView === 'classes' && activeSchool === 'all' ? 'ink' : 'quiet'}
                size="small"
                width="words"
                onClick={() => pickSchool('all')}
                data-testid="library-tab-classes"
              >
                Classes
              </Key>
              {joinedSchools.map(school => {
                const on = activeView === 'classes' && activeSchool === school.id
                return (
                  <Key
                    key={school.id}
                    role="tab"
                    aria-selected={on}
                    tone={on ? 'ink' : 'quiet'}
                    size="small"
                    width="words"
                    onClick={() => pickSchool(school.id)}
                    data-testid="library-tab-school"
                  >
                    {school.name}
                  </Key>
                )
              })}
            </div>
          )}
          <div className="sx-lib-bar-end">
            <Key
              tone="quiet"
              size="small"
              width="words"
              aria-pressed={hideFinished}
              className={hideFinished ? 'is-on' : undefined}
              onClick={toggleHideFinished}
              data-testid="library-hide-finished"
            >
              {hideFinished ? 'Show Finished' : 'Hide Finished'}
            </Key>
            {hasClasses && (
              <Key
                tone={activeView === 'library' ? 'ink' : 'quiet'}
                size="small"
                width="words"
                aria-pressed={activeView === 'library'}
                onClick={() => switchView(activeView === 'library' ? 'classes' : 'library')}
                data-testid="library-full"
              >
                {activeView === 'library' ? 'Back to Classes' : 'Full Library'}
              </Key>
            )}
          </div>
        </div>
      )}

      {status === 'loading' ? (
        <LibraryLoadingSkeleton lastKnownCount={readLastKnownCourseCount()} />
      ) : status === 'failed' ? (
        <FailedLibraryState
          onTryAgain={() => {
            setTimedOut(false)
            liveData.retry()
          }}
          onGoHome={() => onNavigate('/')}
        />
      ) : isEmpty ? (
        <div className="sx-lib-empty" data-testid="library-empty">
          <p className="sx-lib-empty-line">
            {isOffline ? 'Your Library is empty, and you are offline. Courses you add show up here.' : 'Your Library is empty. Add your classes from your school, or a course of your own.'}
          </p>
          <ul className="sx-lib-grid sx-lib-empty-grid" role="list">
            <AddTile label="Add a Class" line="From your school's link or code" icon="class" href="#/library" onPress={openAddClass} testId="library-add-class" />
            <AddTile label="Add a Course" line="From Syntax, or one you make" icon="course" href="#/add" onPress={openAddCourse} testId="library-add-course" />
          </ul>
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {activeView === 'classes' ? (
            <m.div key="classes" className="sx-lib-view" {...swap} data-testid="library-classes">
              {chosenClass && (
                <Key tone="quiet" size="small" width="words" className="sx-lib-all-classes" onClick={() => setChosenClass(null)}>
                  All Classes
                </Key>
              )}
              {currentClasses.length === 0 && !query ? (
                <p className="sx-lib-class-note">No classes this year here yet.</p>
              ) : (
                renderClassGroup(currentClasses)
              )}
              {query && currentClasses.every(k => !k.courses.some(showCourse)) && (
                <NothingFoundState
                  query={searchValue}
                  filterLabel={null}
                  otherMatchCount={courses.filter(c => matchesSearch(c, query)).length}
                  isOffline={isOffline}
                  onSearchAllOfSyntax={onSearchAllOfSyntax}
                  onShowAllMatches={() => switchView('library')}
                  onClearSearch={() => onSearchChange('')}
                  onShowAllCourses={() => switchView('library')}
                  onMakeCourse={() => openCreate('library-search', query)}
                />
              )}
              {pastClasses.length > 0 && !chosenClass && (
                <div className="sx-lib-past">
                  <Key
                    tone="quiet"
                    size="small"
                    width="words"
                    aria-expanded={pastOpen}
                    onClick={() => setPastOpen(o => !o)}
                    data-testid="library-past-classes"
                  >
                    {pastOpen ? 'Hide Past Classes' : 'Past Classes'}
                  </Key>
                  <AnimatePresence initial={false}>
                    {pastOpen && (
                      <m.div
                        key="past"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24 }}
                        className="sx-lib-past-body"
                      >
                        {[...new Set(pastClasses.map(k => k.schoolClass.year))].map(year => (
                          <div key={year}>
                            <h2 className="sx-lib-section-title">{year}, Year Over</h2>
                            {renderClassGroup(pastClasses.filter(k => k.schoolClass.year === year))}
                          </div>
                        ))}
                      </m.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </m.div>
          ) : (
            <m.div key="library" className="sx-lib-view" {...swap} data-testid="library-full-view">
              {earned.length > 0 && !query && (
                <section className="sx-lib-cards" aria-label="Your Cards">
                  <div className="sx-lib-cards-head">
                    <h2 className="sx-lib-section-title">Your Cards</h2>
                    <Key
                      tone="quiet"
                      size="small"
                      width="words"
                      href="#/profile?show=cards"
                      onClick={event => {
                        if (!plainClick(event)) return
                        event.preventDefault()
                        onNavigate('/profile?show=cards')
                      }}
                    >
                      See All
                    </Key>
                  </div>
                  <EarnedCardFan courses={earned} />
                </section>
              )}
              {libraryCourses.length === 0 ? (
                query ? (
                  <NothingFoundState
                    query={searchValue}
                    filterLabel={hideFinished ? 'Hide Finished' : null}
                    otherMatchCount={courses.filter(c => matchesSearch(c, query)).length}
                    isOffline={isOffline}
                    onSearchAllOfSyntax={onSearchAllOfSyntax}
                    onShowAllMatches={toggleHideFinished}
                    onClearSearch={() => onSearchChange('')}
                    onShowAllCourses={toggleHideFinished}
                    onMakeCourse={() => openCreate('library-search', query)}
                  />
                ) : (
                  <p className="sx-lib-class-note">Every course is finished. Press Show Finished to see them.</p>
                )
              ) : (
                <ul className="sx-lib-grid" role="list" aria-label="Your Courses" data-testid="library-grid">
                  {libraryCourses.map(course => (
                    <CourseTile
                      key={course.id}
                      course={course}
                      isOffline={isOffline}
                      justAdded={justAddedId === course.id}
                      onOpen={openCourse}
                      registerRef={registerRef}
                    />
                  ))}
                  {!query && (
                    <AddTile label="Add a Course" line="From Syntax, or one you make" icon="course" href="#/add" onPress={openAddCourse} testId="library-add-course-tile" />
                  )}
                </ul>
              )}
              {query && (
                <Key tone="quiet" size="small" width="words" className="sx-lib-search-more" onClick={onSearchAllOfSyntax} data-testid="library-search-all">
                  Search All of Syntax
                </Key>
              )}
            </m.div>
          )}
        </AnimatePresence>
      )}

      <AddSchoolDialog
        open={addOpen}
        initialSchool={addSchool}
        joined={joined}
        onClose={() => setAddOpen(false)}
        onSaved={() => {
          setAddOpen(false)
          setView('classes')
          writeStored(VIEW_KEY, 'classes')
        }}
      />
    </section>
  )
}
