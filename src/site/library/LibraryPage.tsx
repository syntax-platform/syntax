import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Play, Plus, Search, X } from 'lucide-react'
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
import { useDevStateSnapshot } from '../core/dev/devStateStore'
import { logDebug, logInfo } from '../core/log'
import { Key } from '../ui/key'
import { CourseTile } from '../courses/CourseTile'
import { Slot } from '../slots/Part'
import { AccoladesSheet } from '../school/AccoladesSheet'
import { DEMO_BUNDLES, getDemoTeacher, type DemoBundle } from '../v3/demoData'
import { installOfficialCourseById } from '../v3/installCourse'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { AccoladeGlyph, BundleGlyph, EverythingGlyph, InteractiveLessonMotif, SubjectGlyph } from '../v3/V3Icons'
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

interface ScrollEdges {
  canUp: boolean
  canDown: boolean
  canLeft: boolean
  canRight: boolean
}

function useScrollEdges(ref: RefObject<HTMLElement | null>, deps: readonly unknown[]): ScrollEdges {
  const [edges, setEdges] = useState<ScrollEdges>({
    canUp: false,
    canDown: false,
    canLeft: false,
    canRight: false,
  })

  const sync = useCallback(() => {
    const el = ref.current
    if (!el) return
    const maxY = Math.max(0, el.scrollHeight - el.clientHeight)
    const maxX = Math.max(0, el.scrollWidth - el.clientWidth)
    const next: ScrollEdges = {
      canUp: maxY > 4 && el.scrollTop > 4,
      canDown: maxY > 4 && el.scrollTop < maxY - 4,
      canLeft: maxX > 4 && el.scrollLeft > 4,
      canRight: maxX > 4 && el.scrollLeft < maxX - 4,
    }
    setEdges(prev =>
      prev.canUp === next.canUp &&
      prev.canDown === next.canDown &&
      prev.canLeft === next.canLeft &&
      prev.canRight === next.canRight
        ? prev
        : next,
    )
  }, [ref])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    sync()
    const raf = requestAnimationFrame(sync)
    el.addEventListener('scroll', sync, { passive: true })
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync)
      ro.observe(el)
    }
    window.addEventListener('resize', sync)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      ro?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync, ...deps])

  return edges
}

/**
 * Installed (With My School) and Library (On My Own):
 * - Fixed-height viewport split on desktop so the header stays rock-solid and
 *   the left group rail and right lesson pane scroll independently with tidy
 *   edge fades and acrylic overflow arrows.
 * - Custom subject and bundle glyphs with zero generic AI tells.
 * - "All Lessons" switches cleanly to the calm Community page.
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
  const devState = useDevStateSnapshot()

  useEffect(() => {
    const id = devState.active?.id
    if (id === 'installed-empty' || id === 'installed-lessons' || id === 'on-my-own') {
      setView('installed')
      setSelectedBundleId(null)
    }
  }, [devState.active?.id])
  const [query, setQuery] = useState(searchValue)
  const [searchOpen, setSearchOpen] = useState(Boolean(searchValue))
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const mainRef = useRef<HTMLElement>(null)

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

  const sidebarEdges = useScrollEdges(sidebarRef, [view, subjects.length, libraryCourses.length])
  const mainEdges = useScrollEdges(mainRef, [view, shown.length, activeBundle?.id ?? ''])

  const scrollSidebar = (axis: 'x' | 'y', direction: 1 | -1) => {
    const el = sidebarRef.current
    if (!el) return
    if (axis === 'y') {
      el.scrollBy({ top: direction * Math.max(140, el.clientHeight * 0.6), behavior: 'smooth' })
    } else {
      el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.7), behavior: 'smooth' })
    }
  }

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
  const showSplit = showInstalled && libraryCourses.length > 0
  const showControls = showSplit && !activeBundle

  return (
    <div
      className={`sx-v3-lib${showSplit ? ' is-split' : ''}`}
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
          {showSplit && (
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
            <Key
              size="small"
              width="words"
              tone="quiet"
              aria-label="Accolades"
              data-testid="library-accolades"
              onClick={() => setAccoladesOpen(true)}
            >
              <AccoladeGlyph size={17} />
              <span className="sx-v3-lib-acc-words">Accolades</span>
            </Key>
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
      ) : libraryCourses.length === 0 ? (
        <section className="sx-inst-empty-stage" data-testid="library-empty">
          <div className="sx-inst-empty-card">
            <span className="sx-inst-empty-motif" aria-hidden="true">
              <InteractiveLessonMotif size={36} />
            </span>
            <h2 className="sx-inst-empty-title">No Lessons Yet</h2>
            <p className="sx-inst-empty-copy">
              Every lesson you add is kept here so you can jump back in anytime.
            </p>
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
        </section>
      ) : (
        <div className="sx-inst-layout" data-testid="installed-split-layout">
          {/* Left rail: scrolls independently with acrylic overflow arrows and edge fades */}
          <div
            className="sx-inst-sidebar-wrap"
            data-can-up={sidebarEdges.canUp ? 'true' : undefined}
            data-can-down={sidebarEdges.canDown ? 'true' : undefined}
            data-can-left={sidebarEdges.canLeft ? 'true' : undefined}
            data-can-right={sidebarEdges.canRight ? 'true' : undefined}
          >
            {sidebarEdges.canUp && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-up"
                aria-label="Scroll groups up"
                onClick={() => scrollSidebar('y', -1)}
              >
                <ChevronUp size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
            {sidebarEdges.canLeft && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-left"
                aria-label="Scroll groups left"
                onClick={() => scrollSidebar('x', -1)}
              >
                <ChevronLeft size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}

            <aside ref={sidebarRef} className="sx-inst-sidebar" aria-label="Lesson Groups" data-testid="installed-sidebar">
              <div className="sx-inst-group">
                <button
                  type="button"
                  className="sx-key-choice sx-inst-nav-btn"
                  aria-pressed={activeSelection.kind === 'all'}
                  data-testid="sidebar-group-all"
                  onClick={() => selectSubject(null)}
                >
                  <span className="sx-inst-glyph-well is-all" aria-hidden="true">
                    <EverythingGlyph size={16} />
                  </span>
                  <span className="sx-inst-nav-label">Everything</span>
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
                            className="sx-inst-glyph-well"
                            aria-hidden="true"
                            style={{ '--well-l': pair.light, '--well-d': pair.dark } as CSSProperties}
                          >
                            <SubjectGlyph subject={subject} size={16} />
                          </span>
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
                        <span
                          className="sx-inst-glyph-well"
                          aria-hidden="true"
                          style={{ '--well-l': pair.light, '--well-d': pair.dark } as CSSProperties}
                        >
                          <BundleGlyph size={16} />
                        </span>
                        <span className="sx-inst-nav-label sx-inst-bundle-label">{bundle.name}</span>
                        <span className="sx-inst-nav-count">{bundle.courseIds.length}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </aside>

            {sidebarEdges.canDown && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-down"
                aria-label="Scroll groups down"
                onClick={() => scrollSidebar('y', 1)}
              >
                <ChevronDown size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
            {sidebarEdges.canRight && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-right"
                aria-label="Scroll groups right"
                onClick={() => scrollSidebar('x', 1)}
              >
                <ChevronRight size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Right content pane: scrolls independently with tidy top/bottom edge fades */}
          <div
            className="sx-inst-main-wrap"
            data-can-up={mainEdges.canUp ? 'true' : undefined}
            data-can-down={mainEdges.canDown ? 'true' : undefined}
          >
            <section ref={mainRef} className="sx-inst-main" aria-label="Lessons Content" data-testid="installed-content">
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
              ) : (
                <>
                  <div className="sx-inst-pane-head">
                    <h2 className="sx-inst-pane-title">
                      {activeSubject ?? 'Everything'}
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
  const pct = courses.length > 0 ? Math.round((completedCount / courses.length) * 100) : 0

  return (
    <div
      className="sx-bundle-pane"
      data-testid={`bundle-pane-${bundle.id}`}
      style={{ '--bnd-l': pair.light, '--bnd-d': pair.dark } as CSSProperties}
    >
      <div className="sx-bundle-hero">
        <div className="sx-bundle-hero-top">
          <span className="sx-bundle-pill">
            <BundleGlyph size={14} />
            <span>Bundle</span>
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
              <Play size={14} strokeWidth={2.5} aria-hidden="true" />
              {completedCount > 0 && completedCount < courses.length ? 'Continue Bundle' : 'Start Bundle'}
            </Key>
          )}
          <div className="sx-bundle-progress-group">
            <span className="sx-bundle-progress-bar" aria-hidden="true">
              <span className="sx-bundle-progress-fill" style={{ width: `${pct}%` }} />
            </span>
            <span className="sx-bundle-progress">
              {completedCount} of {courses.length} Done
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
