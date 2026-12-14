import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Award, Layers, LayoutGrid, Play, Plus, Search, Sparkles, X } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import {
  clearLeftLibrary,
  finishedLessonCount,
  getNextLessonForCourse,
  markLeftLibrary,
  useSiteCourses,
  type SiteCourse,
} from '../courses'
import { logDebug, logInfo } from '../core/log'
import { Key } from '../ui/key'
import { CourseTile } from '../courses/CourseTile'
import { Slot } from '../slots/Part'
import { AccoladesSheet } from '../school/AccoladesSheet'
import { DEMO_BUNDLES, getDemoTeacher, type DemoBundle } from '../v3/demoData'
import { installOfficialCourseById } from '../v3/installCourse'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { CommunityView, COMMUNITY_SITE_URL } from './CommunityView'
import { siteCourseToLibraryCourse } from './libraryData'
import {
  buildLibraryUrl,
  filterAndOrderCourses,
  getAvailableSubjects,
  getVisibleStripStates,
  parseStripStateFromSearch,
  parseSubjectFromSearch,
  readSavedOrder,
  saveOrder,
  type CourseCoverHue,
  type LibraryCourse,
  type LibraryOrder,
  type LibraryStripState,
} from './libraryModel'
import type { LibraryLoadStatus } from './libraryData'
import { LibraryStrip } from './LibraryStrip'
import { LibraryViewMenu } from './LibraryViewMenu'
import './library.css'

export { COMMUNITY_SITE_URL }

function badgeCourse(course: SiteCourse) {
  return {
    id: course.id,
    name: course.name,
    completedLessons: finishedLessonCount(course),
    totalLessons: course.lessons.length,
    hasOpenedLesson: finishedLessonCount(course) > 0,
    hue: course.cover.hue,
    art: course.cover.art,
  }
}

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
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

type PageView = 'installed' | 'community'
type SidebarSelection =
  | { kind: 'all' }
  | { kind: 'subject'; subject: string }
  | { kind: 'bundle'; bundleId: string }

const SUBJECT_ORDER = ['Math', 'Science', 'Computing', 'Data']
const SUBJECT_HUES: Readonly<Record<string, CourseCoverHue>> = {
  Math: 'blue',
  Science: 'orange',
  Computing: 'emerald',
  Data: 'violet',
}

/**
 * Installed (With My School) and Library (On My Own):
 * - Left sidebar with raised 3D buttons to switch between All Lessons, Subjects,
 *   and Bundles (e.g. "Study Kit for Friday's Math Test"), scrolling independently
 *   from the content pane on the right.
 * - Right pane keeps the original progress strip and Order menu, plus per-lesson
 *   management menus so students can easily organize or remove installed lessons.
 * - "All Lessons" opens the calm Community page in the same Syntax style.
 */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, samplesOverride, onNotice }: LibraryPageProps) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const { courses: siteCourses, allKnown } = useSiteCourses({ samples: samplesOverride })
  const cleanLoc = location.split('?')[0] ?? '/library'
  const isInstalledPlace = cleanLoc === '/installed' || cleanLoc === '/others'
  const base = isInstalledPlace ? '/installed' : '/library'

  const [view, setView] = useState<PageView>('installed')
  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(null)
  const [query, setQuery] = useState(searchValue)
  const [searchOpen, setSearchOpen] = useState(Boolean(searchValue))
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const pageTabs: readonly CapsuleChoice<PageView>[] = useMemo(
    () => [
      { value: 'installed', label: isInstalledPlace ? 'Installed' : 'Your Lessons' },
      { value: 'community', label: 'All Lessons' },
    ],
    [isInstalledPlace],
  )

  useEffect(() => {
    setQuery(searchValue)
    if (searchValue) setSearchOpen(true)
  }, [searchValue])

  const changeQuery = (next: string) => {
    setQuery(next)
    onSearchChange(next)
  }

  useEffect(() => {
    if (searchOpen) requestAnimationFrame(() => searchInputRef.current?.focus())
  }, [searchOpen])

  const libraryCourses = useMemo(() => siteCourses.map(siteCourseToLibraryCourse), [siteCourses])
  const siteById = useMemo(() => new Map(siteCourses.map(c => [c.id, c])), [siteCourses])
  const allKnownById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])
  const installedIds = useMemo(() => new Set(siteCourses.map(c => c.id)), [siteCourses])

  const visibleStates = useMemo(() => getVisibleStripStates(libraryCourses), [libraryCourses])
  const subjects = useMemo(() => {
    const raw = getAvailableSubjects(libraryCourses)
    return [...raw].sort((a, b) => {
      const ia = SUBJECT_ORDER.indexOf(a)
      const ib = SUBJECT_ORDER.indexOf(b)
      return (ia >= 0 ? ia : 99) - (ib >= 0 ? ib : 99) || a.localeCompare(b)
    })
  }, [libraryCourses])

  const subjectCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of libraryCourses) {
      const s = c.subject?.trim()
      if (s) map.set(s, (map.get(s) ?? 0) + 1)
    }
    return map
  }, [libraryCourses])

  const activeState: LibraryStripState = parseStripStateFromSearch(searchString, visibleStates)
  const activeSubject = parseSubjectFromSearch(searchString, subjects)

  const activeSelection: SidebarSelection = selectedBundleId
    ? { kind: 'bundle', bundleId: selectedBundleId }
    : activeSubject
      ? { kind: 'subject', subject: activeSubject }
      : { kind: 'all' }

  const activeBundle: DemoBundle | null = selectedBundleId
    ? DEMO_BUNDLES.find(b => b.id === selectedBundleId) ?? null
    : null

  const shown = useMemo(
    () => filterAndOrderCourses(libraryCourses, { state: activeState, subject: activeSubject, query, order }),
    [libraryCourses, activeState, activeSubject, query, order],
  )

  const selectState = useCallback(
    (next: LibraryStripState) => {
      logDebug('library', 'library.filter_changed', `Changed the filter to ${next}.`, { from: activeState, to: next })
      setLocation(buildLibraryUrl({ state: next, subject: activeSubject, base }))
    },
    [activeState, activeSubject, base, setLocation],
  )

  const selectSubject = useCallback(
    (next: string | null) => {
      setSelectedBundleId(null)
      logDebug('library', 'library.subject_changed', `Changed the subject to ${next ?? 'all subjects'}.`, { to: next })
      setLocation(buildLibraryUrl({ state: activeState, subject: next, base }))
    },
    [activeState, base, setLocation],
  )

  const selectBundle = useCallback((bundleId: string) => {
    setSelectedBundleId(bundleId)
  }, [])

  const selectOrder = useCallback((next: LibraryOrder) => {
    setOrder(next)
    saveOrder(next)
  }, [])

  const closeSearch = () => {
    changeQuery('')
    setSearchOpen(false)
  }

  const clearAll = () => {
    changeQuery('')
    setSelectedBundleId(null)
    setLocation(buildLibraryUrl({ state: 'all', subject: null, base }))
  }

  const openLesson = (courseId: string, courseName?: string) => {
    logInfo('course', 'course.opened', `Opened lesson "${courseName ?? courseId}" from ${isInstalledPlace ? 'Installed' : 'Library'}.`, {
      courseId,
      courseName: courseName ?? courseId,
      source: isInstalledPlace ? 'installed' : 'library',
    })
    onNavigate(`/course/${encodeURIComponent(courseId)}`)
  }

  const handleRemoveLesson = (course: LibraryCourse) => {
    markLeftLibrary(course.id)
    logInfo('library', 'library.lesson_removed', `Removed "${course.name}" from Installed.`, { courseId: course.id })
    onNotice?.(
      `Removed ${course.name} from Installed`,
      () => {
        clearLeftLibrary(course.id)
      },
      'Undo',
    )
  }

  const renderLessonTile = (course: LibraryCourse, allowManage = true) => {
    const site = siteById.get(course.id)
    return (
      <CourseTile
        key={course.id}
        id={course.id}
        name={course.name}
        hue={course.hue}
        done={course.completedLessons}
        total={course.totalLessons}
        testId="library-course-card"
        onOpen={() => openLesson(course.id, course.name)}
        onRemove={allowManage ? () => handleRemoveLesson(course) : undefined}
        extra={site && <Slot id="library.card.badge@1" model={{ course: badgeCourse(site) }} className="sx-v3-lib-badge-slot" />}
      />
    )
  }

  const showInstalled = view === 'installed'
  const showControls = showInstalled && !activeBundle && libraryCourses.length > 0

  return (
    <div
      className={`sx-v3-lib${showInstalled ? ' is-split' : ''}`}
      data-testid="page-library"
      data-place={isInstalledPlace ? 'installed' : 'library'}
    >
      <header className="sx-v3-lib-bar">
        <h1 className="sx-v3-lib-title">{isInstalledPlace ? 'Installed' : 'Library'}</h1>

        <div className="sx-v3-lib-center">
          <CapsuleControl
            choices={pageTabs}
            value={view}
            onChange={setView}
            ariaLabel="Lesson Views"
            testId="library-tab-switch"
          />
        </div>

        <div className="sx-v3-lib-tools">
          {showInstalled && (
            <div className={`sx-v3-lib-search${searchOpen ? ' is-open' : ''}`} data-testid="library-search-box">
              {searchOpen ? (
                <div className="sx-v3-lib-search-field">
                  <Search size={15} strokeWidth={2.2} className="sx-v3-lib-search-ico" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    className="sx-v3-lib-search-input"
                    placeholder="Search Lessons"
                    aria-label="Search Lessons"
                    data-testid="library-search-input"
                    value={query}
                    onChange={e => changeQuery(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') closeSearch()
                    }}
                  />
                  <button
                    type="button"
                    className="sx-v3-lib-search-close"
                    aria-label="Close Search"
                    data-testid="library-search-close"
                    onClick={closeSearch}
                  >
                    <X size={15} strokeWidth={2.3} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="sx-key-tool sx-v3-lib-search-btn"
                  aria-label="Search Lessons"
                  title="Search Lessons"
                  data-testid="library-search-toggle"
                  onClick={() => setSearchOpen(true)}
                >
                  <span>
                    <Search size={17} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                </button>
              )}
            </div>
          )}

          {!isInstalledPlace && (
            <button
              type="button"
              className="sx-key-tool sx-v3-lib-search-btn"
              aria-label="Accolades"
              title="Accolades"
              data-testid="library-accolades"
              onClick={() => setAccoladesOpen(true)}
            >
              <span>
                <Award size={18} strokeWidth={2.1} aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </header>

      {!showInstalled ? (
        <CommunityView
          allKnown={allKnown}
          installedIds={installedIds}
          onOpenLesson={id => openLesson(id)}
          onAddFromFile={() => onNavigate('/add')}
          onNotice={msg => onNotice?.(msg)}
        />
      ) : (
        <div className="sx-inst-layout" data-testid="installed-split-layout">
          {/* Left sidebar: All, Subjects, and Bundles (scrolls independently on desktop) */}
          <aside className="sx-inst-sidebar" aria-label="Lesson Groups" data-testid="installed-sidebar">
            <div className="sx-inst-group">
              <button
                type="button"
                className="sx-key-choice sx-inst-nav-btn"
                aria-pressed={activeSelection.kind === 'all'}
                data-testid="sidebar-group-all"
                onClick={() => selectSubject(null)}
              >
                <LayoutGrid size={16} strokeWidth={2.1} aria-hidden="true" />
                <span className="sx-inst-nav-label">All Lessons</span>
                <span className="sx-inst-nav-count">{libraryCourses.length}</span>
              </button>
            </div>

            {subjects.length > 0 && (
              <div className="sx-inst-group">
                <h2 className="sx-inst-group-heading">Subjects</h2>
                <div className="sx-inst-group-list">
                  {subjects.map(subject => {
                    const hue = SUBJECT_HUES[subject] ?? 'blue'
                    const pair = COURSE_HUE_LINE_COLORS[hue]
                    const isSelected = activeSelection.kind === 'subject' && activeSelection.subject === subject
                    return (
                      <button
                        key={subject}
                        type="button"
                        className="sx-key-choice sx-inst-nav-btn"
                        aria-pressed={isSelected}
                        data-testid={`sidebar-subject-${subject.toLowerCase().replace(/\s+/g, '-')}`}
                        onClick={() => selectSubject(subject)}
                      >
                        <span
                          className="sx-inst-dot"
                          aria-hidden="true"
                          style={{ '--dot-l': pair.light, '--dot-d': pair.dark } as CSSProperties}
                        />
                        <span className="sx-inst-nav-label">{subject}</span>
                        <span className="sx-inst-nav-count">{subjectCounts.get(subject) ?? 0}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="sx-inst-group">
              <h2 className="sx-inst-group-heading">Bundles</h2>
              <div className="sx-inst-group-list">
                {DEMO_BUNDLES.map(bundle => {
                  const pair = COURSE_HUE_LINE_COLORS[bundle.colour]
                  const isSelected = activeSelection.kind === 'bundle' && activeSelection.bundleId === bundle.id
                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      className="sx-key-choice sx-inst-nav-btn sx-inst-bundle-btn"
                      aria-pressed={isSelected}
                      data-testid={`sidebar-bundle-${bundle.id}`}
                      onClick={() => selectBundle(bundle.id)}
                    >
                      <Layers
                        size={15}
                        strokeWidth={2.2}
                        className="sx-inst-bundle-ico"
                        style={{ color: isSelected ? 'currentColor' : pair.light }}
                        aria-hidden="true"
                      />
                      <span className="sx-inst-nav-label">{bundle.name}</span>
                      <span className="sx-inst-nav-count">{bundle.courseIds.length}</span>
                    </button>
                  )
                })}
              </div>
              <p className="sx-inst-bundle-hint">
                <Sparkles size={13} strokeWidth={2.1} aria-hidden="true" />
                <span>Make your own bundles in Create soon.</span>
              </p>
            </div>
          </aside>

          {/* Right content pane (scrolls independently on desktop) */}
          <section className="sx-inst-main" aria-label="Lessons Content" data-testid="installed-content">
            <Slot
              id="library.before-grid@1"
              model={{
                count: shown.length,
                total: libraryCourses.length,
                activeState,
                activeSubject,
                searchValue: query,
              }}
              className="sx-v3-lib-slot"
            />

            {activeBundle ? (
              <BundleDetailPane
                bundle={activeBundle}
                siteById={siteById}
                allKnownById={allKnownById}
                query={query}
                onOpenLesson={(courseId, lessonId) => {
                  if (!installedIds.has(courseId)) installOfficialCourseById(courseId)
                  onNavigate(
                    lessonId
                      ? `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`
                      : `/course/${encodeURIComponent(courseId)}`,
                  )
                }}
              />
            ) : libraryCourses.length === 0 ? (
              <div className="sx-v3-lib-empty" data-testid="library-empty">
                <h2>No Lessons Yet</h2>
                <p>Every lesson you add is kept here so you can jump back in anytime.</p>
                <div className="sx-v3-lib-empty-actions">
                  <Key size="small" width="words" data-testid="library-add-course" onClick={() => onNavigate('/add')}>
                    <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                    Add a Lesson
                  </Key>
                  <Key size="small" width="words" tone="quiet" onClick={() => setView('community')}>
                    Browse All Lessons
                  </Key>
                </div>
              </div>
            ) : (
              <>
                <div className="sx-inst-pane-head">
                  <h2 className="sx-inst-pane-title">
                    {activeSubject ?? 'All Lessons'}
                  </h2>
                  <Key
                    size="small"
                    width="words"
                    tone="quiet"
                    data-testid="installed-add-btn"
                    onClick={() => onNavigate('/add')}
                  >
                    <Plus size={15} strokeWidth={2.3} aria-hidden="true" />
                    Add a Lesson
                  </Key>
                </div>

                {showControls && (
                  <div className="sx-lib-controls-row" data-testid="library-controls-row">
                    {visibleStates.length > 1 && (
                      <LibraryStrip states={visibleStates} activeState={activeState} onSelect={selectState} />
                    )}
                    <LibraryViewMenu
                      activeOrder={order}
                      onSelectOrder={selectOrder}
                      subjects={subjects.length > 1 ? subjects : []}
                      activeSubject={activeSubject}
                      onSelectSubject={selectSubject}
                    />
                  </div>
                )}

                {shown.length === 0 ? (
                  <div className="sx-v3-lib-empty" data-testid="library-nothing-found">
                    <h2>Nothing Matches</h2>
                    <p>Try a different search or show every lesson.</p>
                    <Key size="small" width="words" tone="quiet" data-testid="library-clear-filter" onClick={clearAll}>
                      Show Every Lesson
                    </Key>
                  </div>
                ) : (
                  <div className="sx-inst-grid" data-testid="library-installed-list">
                    {shown.map(course => renderLessonTile(course, true))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {!isInstalledPlace && <AccoladesSheet open={accoladesOpen} onClose={() => setAccoladesOpen(false)} />}
    </div>
  )
}

function BundleDetailPane({
  bundle,
  siteById,
  allKnownById,
  query,
  onOpenLesson,
}: {
  bundle: DemoBundle
  siteById: ReadonlyMap<string, SiteCourse>
  allKnownById: ReadonlyMap<string, SiteCourse>
  query: string
  onOpenLesson: (courseId: string, lessonId?: string) => void
}) {
  const maker = getDemoTeacher(bundle.makerId)
  const pair = COURSE_HUE_LINE_COLORS[bundle.colour]

  const courses = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list: SiteCourse[] = []
    for (const id of bundle.courseIds) {
      const course = siteById.get(id) ?? allKnownById.get(id)
      if (!course) continue
      if (q && !course.name.toLowerCase().includes(q)) continue
      list.push(course)
    }
    return list
  }, [bundle.courseIds, siteById, allKnownById, query])

  const completedCount = courses.filter(c => c.lessons.length > 0 && finishedLessonCount(c) >= c.lessons.length).length
  const nextCourse = courses.find(c => finishedLessonCount(c) < c.lessons.length) ?? courses[0] ?? null

  return (
    <div
      className="sx-bundle-pane"
      data-testid={`bundle-pane-${bundle.id}`}
      style={{ '--bnd-l': pair.light, '--bnd-d': pair.dark } as CSSProperties}
    >
      <div className="sx-bundle-hero">
        <div className="sx-bundle-hero-accent" aria-hidden="true" />
        <div className="sx-bundle-hero-body">
          <div className="sx-bundle-hero-meta">
            <span className="sx-bundle-pill">
              <Layers size={13} strokeWidth={2.3} aria-hidden="true" />
              Bundle
            </span>
            <span className="sx-bundle-maker">
              <TeacherAvatar avatar={maker.avatar} name={maker.name} size={22} />
              <span>{maker.name}</span>
            </span>
          </div>
          <h2 className="sx-bundle-title">{bundle.name}</h2>
          <p className="sx-bundle-desc">{bundle.description}</p>
          <div className="sx-bundle-foot">
            {nextCourse && (
              <Key
                size="small"
                width="words"
                data-testid="bundle-start-btn"
                onClick={() => {
                  const next = getNextLessonForCourse(nextCourse)
                  onOpenLesson(nextCourse.id, next.lessonId)
                }}
              >
                <Play size={15} strokeWidth={2.4} aria-hidden="true" />
                {completedCount > 0 && completedCount < courses.length ? 'Continue Bundle' : 'Start Bundle'}
              </Key>
            )}
            <span className="sx-bundle-progress">
              {completedCount} of {courses.length} Completed
            </span>
          </div>
        </div>
      </div>

      <div className="sx-inst-grid">
        {courses.map(course => (
          <CourseTile
            key={course.id}
            id={course.id}
            name={course.name}
            hue={course.cover.hue}
            done={finishedLessonCount(course)}
            total={course.lessons.length}
            testId="library-course-card"
            onOpen={() => onOpenLesson(course.id)}
          />
        ))}
      </div>
    </div>
  )
}
