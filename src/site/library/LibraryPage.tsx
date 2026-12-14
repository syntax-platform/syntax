import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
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
import { useColorMode } from '../core/theme/colorMode'
import { logDebug, logInfo } from '../core/log'
import { Key } from '../ui/key'
import { MenuItem, MenuPanel } from '../ui/menu'
import { Slot } from '../slots/Part'
import { AccoladesButton } from '../school/AccoladesButton'
import { AccoladesSheet } from '../school/AccoladesSheet'
import {
  DEMO_BUNDLES,
  bundleStandingLabel,
  getDemoTeacher,
  type DemoBundle,
} from '../v3/demoData'
import { installOfficialCourseById } from '../v3/installCourse'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { EverythingGlyph, InteractiveLessonMotif, SubjectGlyph } from '../v3/V3Icons'
import {
  AiPreviewSheet,
  hasPreviewedAiLesson,
  readAiFeedback,
  saveAiFeedback,
} from './AiPreviewSheet'
import { CommunityView, COMMUNITY_SITE_URL } from './CommunityView'
import { siteCourseToLibraryCourse } from './libraryData'
import {
  buildLibraryUrl,
  getAvailableSubjects,
  matchesSearch,
  parseSubjectFromSearch,
  type CourseCoverHue,
  type LibraryCourse,
} from './libraryModel'
import type { LibraryLoadStatus } from './libraryData'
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

function isCourseFinished(done: number, total: number): boolean {
  return total > 0 && done >= total
}

function isAiMadeCourse(course: { isSample?: boolean; author?: string }, inAiBundle = false): boolean {
  if (inAiBundle) return true
  if (course.author && /\bAI\b/i.test(course.author)) return true
  if (course.isSample === false) return true
  return false
}

/**
 * Compact SVG progress ring for bundle tiles in the left rail (28px).
 */
function MiniRing({ pct, hue }: { pct: number; hue: CourseCoverHue }) {
  const r = 10.5
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.max(0, Math.min(100, pct)) / 100)
  const pair = COURSE_HUE_LINE_COLORS[hue]
  const done = pct >= 100
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 28 28"
      className="sx-inst-ring"
      aria-hidden="true"
      style={{ '--ring-l': done ? 'var(--sx-right-line)' : pair.light, '--ring-d': done ? 'var(--sx-right-line)' : pair.dark } as CSSProperties}
    >
      <circle cx="14" cy="14" r={r} fill="none" stroke="var(--sx-tint-3)" strokeWidth="2.8" />
      {pct > 0 && (
        <circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          stroke="var(--ring-l)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 14 14)"
        />
      )}
      {done && (
        <path
          d="M10.2 14.3L12.7 16.8L17.8 11.7"
          fill="none"
          stroke="var(--sx-right-line)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

/**
 * Installed (With My School) & Library (On My Own), AGREED.md section 4, R6, R7, R8, R14, R15:
 * - No page heading and no repeated "Installed".
 * - Top bar: ONE row. Browse All appears ONLY in With My School mode.
 * - Left rail: 340px, scrolls on its own, arrows ONLY on overflow.
 *   Bundles first (88px separated tiles, 48px maker face, Official/Community/Made With AI in words),
 *   then Subjects, then Everything.
 * - Right pane: group header with maker, standing, Start/Continue, then lessons.
 *   Bundles keep numbered order with finished rows shrunk to 58px.
 *   Subjects and Everything fold finished lessons into a closed Finished folder at the bottom.
 * - AI lessons open on Preview with Start Lesson and Not What I Wanted; finished AI lessons ask "Was This Right?".
 * - Phone: at most two chrome rows before the first lesson.
 */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, samplesOverride, onNotice }: LibraryPageProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const { courses: siteCourses, allKnown } = useSiteCourses({ samples: samplesOverride })
  const cleanLoc = location.split('?')[0] ?? '/library'
  const isInstalledPlace = cleanLoc === '/installed' || cleanLoc === '/others'
  const base = isInstalledPlace ? '/installed' : '/library'

  const [view, setView] = useState<PageView>('installed')
  const devState = useDevStateSnapshot()

  // Browse All appears only in With My School mode (AGREED.md section 4).
  useEffect(() => {
    if (!isInstalledPlace && view === 'community') {
      setView('installed')
    }
  }, [isInstalledPlace, view])

  const libraryCourses = useMemo(() => siteCourses.map(siteCourseToLibraryCourse), [siteCourses])
  const siteById = useMemo(() => new Map(siteCourses.map(c => [c.id, c])), [siteCourses])
  const allKnownById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])
  const installedIds = useMemo(() => new Set(siteCourses.map(c => c.id)), [siteCourses])

  const subjects = useMemo(() => {
    const raw = getAvailableSubjects(libraryCourses)
    return [...raw].sort((a, b) => {
      const ia = SUBJECT_ORDER.indexOf(a)
      const ib = SUBJECT_ORDER.indexOf(b)
      return (ia >= 0 ? ia : 99) - (ib >= 0 ? ib : 99) || a.localeCompare(b)
    })
  }, [libraryCourses])

  const activeSubjectFromUrl = parseSubjectFromSearch(searchString, subjects)

  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(() => {
    if (activeSubjectFromUrl) return null
    return isInstalledPlace && DEMO_BUNDLES.length > 0 ? DEMO_BUNDLES[0]!.id : null
  })
  const [finishedFolderOpen, setFinishedFolderOpen] = useState(false)
  const [query, setQuery] = useState(searchValue)
  const [searchOpen, setSearchOpen] = useState(Boolean(searchValue))
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const [accoladesCourseId, setAccoladesCourseId] = useState<string | null>(null)
  const [previewTarget, setPreviewTarget] = useState<{ course: SiteCourse; makerName?: string } | null>(null)
  const [feedbackMap, setFeedbackMap] = useState<Record<string, 'yes' | 'no'>>({})

  const searchInputRef = useRef<HTMLInputElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const id = devState.active?.id
    if (id === 'installed-empty' || id === 'installed-lessons' || id === 'on-my-own') {
      setView('installed')
    }
  }, [devState.active?.id])

  useEffect(() => {
    setQuery(searchValue)
    if (searchValue) setSearchOpen(true)
  }, [searchValue])

  const changeQuery = (next: string) => {
    setQuery(next)
    onSearchChange(next)
  }

  useEffect(() => {
    // Only focus when user explicitly opens search (never auto-focus on phone arrival).
    if (searchOpen && !searchValue) {
      requestAnimationFrame(() => searchInputRef.current?.focus())
    }
  }, [searchOpen, searchValue])

  const pageTabs: readonly CapsuleChoice<PageView>[] = useMemo(
    () => [
      { value: 'installed', label: 'My Lessons' },
      { value: 'community', label: 'Browse All' },
    ],
    [],
  )

  const activeSubject = selectedBundleId ? null : activeSubjectFromUrl
  const activeSelection: SidebarSelection = selectedBundleId
    ? { kind: 'bundle', bundleId: selectedBundleId }
    : activeSubject
      ? { kind: 'subject', subject: activeSubject }
      : { kind: 'all' }

  const activeBundle: DemoBundle | null = selectedBundleId
    ? DEMO_BUNDLES.find(b => b.id === selectedBundleId) ?? null
    : null

  const activeTotalRemaining = useMemo(
    () => libraryCourses.filter(c => !isCourseFinished(c.completedLessons, c.totalLessons)).length,
    [libraryCourses],
  )

  const subjectRemainingCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of libraryCourses) {
      const s = c.subject?.trim()
      if (!s) continue
      if (!isCourseFinished(c.completedLessons, c.totalLessons)) {
        map.set(s, (map.get(s) ?? 0) + 1)
      }
    }
    return map
  }, [libraryCourses])

  const { activeLessons, finishedLessons } = useMemo(() => {
    const filtered = libraryCourses.filter(c => {
      if (activeSubject && c.subject !== activeSubject) return false
      if (query.trim() && !matchesSearch(c, query)) return false
      return true
    })
    const active: LibraryCourse[] = []
    const done: LibraryCourse[] = []
    for (const c of filtered) {
      if (isCourseFinished(c.completedLessons, c.totalLessons)) done.push(c)
      else active.push(c)
    }
    return { activeLessons: active, finishedLessons: done }
  }, [libraryCourses, activeSubject, query])

  const sidebarEdges = useScrollEdges(sidebarRef, [view, subjects.length, libraryCourses.length])
  const mainEdges = useScrollEdges(mainRef, [view, activeLessons.length, finishedLessons.length, activeBundle?.id ?? ''])

  const scrollSidebar = (axis: 'x' | 'y', direction: 1 | -1) => {
    const el = sidebarRef.current
    if (!el) return
    if (axis === 'y') {
      el.scrollBy({ top: direction * Math.max(160, el.clientHeight * 0.6), behavior: 'smooth' })
    } else {
      el.scrollBy({ left: direction * Math.max(180, el.clientWidth * 0.7), behavior: 'smooth' })
    }
  }

  const selectSubject = useCallback(
    (next: string | null) => {
      setSelectedBundleId(null)
      setFinishedFolderOpen(false)
      logDebug('library', 'library.subject_changed', `Changed the subject to ${next ?? 'everything'}.`, { to: next })
      setLocation(buildLibraryUrl({ state: 'all', subject: next, base }))
    },
    [base, setLocation],
  )

  const selectBundle = useCallback((bundleId: string) => {
    setSelectedBundleId(bundleId)
    setFinishedFolderOpen(false)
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

  const navigateToLesson = (courseId: string, courseName?: string, lessonId?: string) => {
    if (!installedIds.has(courseId)) installOfficialCourseById(courseId)
    logInfo('course', 'course.opened', `Opened lesson "${courseName ?? courseId}" from ${isInstalledPlace ? 'Installed' : 'Library'}.`, {
      courseId,
      courseName: courseName ?? courseId,
      source: isInstalledPlace ? 'installed' : 'library',
    })
    onNavigate(
      lessonId
        ? `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}`
        : `/course/${encodeURIComponent(courseId)}`,
    )
  }

  const handleOpenCourse = (courseId: string, opts?: { inAiBundle?: boolean; makerName?: string; lessonId?: string }) => {
    const site = siteById.get(courseId) ?? allKnownById.get(courseId)
    const done = site ? finishedLessonCount(site) : 0
    const isAi = site ? isAiMadeCourse(site, Boolean(opts?.inAiBundle)) : Boolean(opts?.inAiBundle)
    if (site && isAi && done === 0 && !hasPreviewedAiLesson(site.id)) {
      setPreviewTarget({ course: site, makerName: opts?.makerName })
      return
    }
    navigateToLesson(courseId, site?.name, opts?.lessonId)
  }

  const handleRemoveLesson = (course: { id: string; name: string }) => {
    markLeftLibrary(course.id)
    logInfo('library', 'library.lesson_removed', `Removed "${course.name}" from Installed.`, { courseId: course.id })
    onNotice?.(
      `Removed ${course.name}`,
      () => {
        clearLeftLibrary(course.id)
      },
      'Undo',
    )
  }

  const openAccoladesForCourse = (courseId?: string) => {
    setAccoladesCourseId(courseId ?? null)
    setAccoladesOpen(true)
  }

  const recordAiFeedback = (courseId: string, answer: 'yes' | 'no') => {
    saveAiFeedback(courseId, answer)
    setFeedbackMap(prev => ({ ...prev, [courseId]: answer }))
    onNotice?.('Feedback sent to Create')
  }

  const showInstalled = view === 'installed' || !isInstalledPlace
  const showSplit = showInstalled && libraryCourses.length > 0

  // Group header primary action for Everything / Subject
  const nextGroupCourse = activeLessons[0] ?? null
  const nextGroupSite = nextGroupCourse ? siteById.get(nextGroupCourse.id) : undefined

  return (
    <div
      className={`sx-v3-lib${showSplit ? ' is-split' : ''}`}
      data-testid="page-library"
      data-place={isInstalledPlace ? 'installed' : 'library'}
    >
      {/* Top bar: strictly ONE compact row. No page heading, no repeated "Installed". */}
      <header className="sx-v3-lib-bar" data-testid="installed-top-bar">
        <div className="sx-v3-lib-left">
          {isInstalledPlace && (
            <CapsuleControl
              choices={pageTabs}
              value={view}
              onChange={setView}
              ariaLabel="Lesson Views"
              testId="library-tab-switch"
            />
          )}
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

          {showInstalled && (
            <Key
              size="small"
              width="words"
              tone="quiet"
              className="sx-v3-lib-add-key"
              aria-label="Add a Lesson"
              data-testid="installed-add-btn"
              onClick={() => onNavigate('/add')}
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span className="sx-v3-lib-add-words">Add a Lesson</span>
            </Key>
          )}

          {!isInstalledPlace && (
            <AccoladesButton
              testId="library-accolades"
              onClick={() => openAccoladesForCourse()}
            />
          )}
        </div>
      </header>

      {!showInstalled ? (
        <CommunityView
          allKnown={allKnown}
          installedIds={installedIds}
          onOpenLesson={id => navigateToLesson(id)}
          onAddFromFile={() => onNavigate('/add')}
          onNotice={msg => onNotice?.(msg)}
        />
      ) : libraryCourses.length === 0 ? (
        <section className="sx-inst-empty-stage" data-testid="library-empty">
          <div className="sx-inst-empty-card">
            <span className="sx-inst-empty-motif" aria-hidden="true">
              <InteractiveLessonMotif size={36} />
            </span>
            <h2 className="sx-inst-empty-title">Nothing Installed Yet</h2>
            <div className="sx-v3-lib-empty-actions">
              <Key size="small" width="words" data-testid="library-add-course" onClick={() => onNavigate('/add')}>
                <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                Add a Lesson
              </Key>
              {isInstalledPlace && (
                <Key size="small" width="words" tone="quiet" onClick={() => setView('community')}>
                  Browse All
                </Key>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="sx-inst-layout" data-testid="installed-split-layout">
          {/* Left rail (340px desk, horizontal strip phone): scrolls on its own, arrows ONLY when overflow */}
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
                aria-label="Scroll Groups Up"
                data-testid="sidebar-arrow-up"
                onClick={() => scrollSidebar('y', -1)}
              >
                <ChevronUp size={16} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
            {sidebarEdges.canLeft && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-left"
                aria-label="Scroll Groups Left"
                data-testid="sidebar-arrow-left"
                onClick={() => scrollSidebar('x', -1)}
              >
                <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}

            <aside ref={sidebarRef} className="sx-inst-sidebar" aria-label="Lesson Groups" data-testid="installed-sidebar">
              {/* 1. Bundles first (88px separated tiles, 48px maker face, standing in words) */}
              <div className="sx-inst-group">
                <h2 className="sx-inst-group-heading">Bundles</h2>
                <div className="sx-inst-group-list">
                  {DEMO_BUNDLES.map(bundle => {
                    const maker = getDemoTeacher(bundle.makerId)
                    const pair = COURSE_HUE_LINE_COLORS[bundle.colour]
                    const isSelected = activeSelection.kind === 'bundle' && activeSelection.bundleId === bundle.id
                    const bundleCourses = bundle.courseIds
                      .map(id => siteById.get(id) ?? allKnownById.get(id))
                      .filter((c): c is SiteCourse => Boolean(c))
                    const doneCount = bundleCourses.filter(c => isCourseFinished(finishedLessonCount(c), c.lessons.length)).length
                    const pct = bundleCourses.length > 0 ? Math.round((doneCount / bundleCourses.length) * 100) : 0
                    const standingWord = bundleStandingLabel(bundle.standing)

                    return (
                      <button
                        key={bundle.id}
                        type="button"
                        className={`sx-inst-tile sx-inst-bundle-tile${isSelected ? ' is-selected' : ''}`}
                        aria-pressed={isSelected}
                        data-testid={`sidebar-bundle-${bundle.id}`}
                        style={{ '--tile-l': pair.light, '--tile-d': pair.dark } as CSSProperties}
                        onClick={() => selectBundle(bundle.id)}
                      >
                        <span className="sx-inst-maker-face">
                          <TeacherAvatar avatar={maker.avatar} name={maker.name} size={48} className="sx-inst-maker-svg" />
                        </span>
                        <span className="sx-inst-tile-copy">
                          <span className="sx-inst-bundle-name">{bundle.name}</span>
                          <span className="sx-inst-bundle-meta">
                            <span>{maker.name}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`sx-inst-standing-word is-${bundle.standing}`}>
                              {standingWord}
                            </span>
                          </span>
                        </span>
                        <MiniRing pct={pct} hue={bundle.colour} />
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 2. Subjects */}
              {subjects.length > 0 && (
                <div className="sx-inst-group">
                  <h2 className="sx-inst-group-heading">Subjects</h2>
                  <div className="sx-inst-group-list">
                    {subjects.map(subject => {
                      const hue = SUBJECT_HUES[subject] ?? 'blue'
                      const pair = COURSE_HUE_LINE_COLORS[hue]
                      const isSelected = activeSelection.kind === 'subject' && activeSelection.subject === subject
                      const left = subjectRemainingCounts.get(subject) ?? 0
                      return (
                        <button
                          key={subject}
                          type="button"
                          className={`sx-inst-tile sx-inst-subject-tile${isSelected ? ' is-selected' : ''}`}
                          aria-pressed={isSelected}
                          data-testid={`sidebar-subject-${subject.toLowerCase().replace(/\s+/g, '-')}`}
                          style={{ '--tile-l': pair.light, '--tile-d': pair.dark } as CSSProperties}
                          onClick={() => selectSubject(subject)}
                        >
                          <span
                            className="sx-inst-glyph-well"
                            aria-hidden="true"
                            style={{ '--well-l': pair.light, '--well-d': pair.dark } as CSSProperties}
                          >
                            <SubjectGlyph subject={subject} size={20} />
                          </span>
                          <span className="sx-inst-tile-copy">
                            <span className="sx-inst-nav-label">{subject}</span>
                            <span className="sx-inst-nav-sub">
                              {left > 0 ? `${left} Left` : 'All Done'}
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* 3. Everything last */}
              <div className="sx-inst-group">
                <button
                  type="button"
                  className={`sx-inst-tile sx-inst-subject-tile${activeSelection.kind === 'all' ? ' is-selected' : ''}`}
                  aria-pressed={activeSelection.kind === 'all'}
                  data-testid="sidebar-group-all"
                  onClick={() => selectSubject(null)}
                >
                  <span className="sx-inst-glyph-well is-all" aria-hidden="true">
                    <EverythingGlyph size={20} />
                  </span>
                  <span className="sx-inst-tile-copy">
                    <span className="sx-inst-nav-label">Everything</span>
                    <span className="sx-inst-nav-sub">
                      {activeTotalRemaining > 0 ? `${activeTotalRemaining} Left` : 'All Done'}
                    </span>
                  </span>
                </button>
              </div>
            </aside>

            {sidebarEdges.canDown && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-down"
                aria-label="Scroll Groups Down"
                data-testid="sidebar-arrow-down"
                onClick={() => scrollSidebar('y', 1)}
              >
                <ChevronDown size={16} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
            {sidebarEdges.canRight && (
              <button
                type="button"
                className="sx-scroll-glass-arrow is-right"
                aria-label="Scroll Groups Right"
                data-testid="sidebar-arrow-right"
                onClick={() => scrollSidebar('x', 1)}
              >
                <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Right content pane */}
          <div
            className="sx-inst-main-wrap"
            data-can-up={mainEdges.canUp ? 'true' : undefined}
            data-can-down={mainEdges.canDown ? 'true' : undefined}
          >
            <section ref={mainRef} className="sx-inst-main" aria-label="Lessons Content" data-testid="installed-content">
              <Slot
                id="library.before-grid@1"
                model={{
                  count: activeLessons.length + finishedLessons.length,
                  total: libraryCourses.length,
                  activeState: 'all',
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
                  dark={dark}
                  feedbackMap={feedbackMap}
                  onOpenLesson={(courseId, lessonId) => {
                    const maker = getDemoTeacher(activeBundle.makerId)
                    handleOpenCourse(courseId, {
                      inAiBundle: activeBundle.standing === 'ai',
                      makerName: maker.name,
                      lessonId,
                    })
                  }}
                  onOpenCard={courseId => openAccoladesForCourse(courseId)}
                  onEditInCreate={() => onNavigate('/create')}
                  onAiFeedback={recordAiFeedback}
                />
              ) : (
                <>
                  {/* Group header with maker/standing, Start or Continue, and progress bar */}
                  <div className="sx-inst-group-hero" data-testid="installed-group-header">
                    <div className="sx-inst-group-hero-top">
                      <span
                        className={`sx-inst-hero-well${activeSubject ? '' : ' is-all'}`}
                        aria-hidden="true"
                        style={
                          activeSubject
                            ? ({
                                '--well-l': COURSE_HUE_LINE_COLORS[SUBJECT_HUES[activeSubject] ?? 'blue'].light,
                                '--well-d': COURSE_HUE_LINE_COLORS[SUBJECT_HUES[activeSubject] ?? 'blue'].dark,
                              } as CSSProperties)
                            : undefined
                        }
                      >
                        {activeSubject ? <SubjectGlyph subject={activeSubject} size={26} /> : <EverythingGlyph size={26} />}
                      </span>
                      <div className="sx-inst-group-hero-copy">
                        <div className="sx-inst-group-title-line">
                          <h2 className="sx-inst-pane-title">{activeSubject ?? 'Everything'}</h2>
                          <span className="sx-bundle-standing-pill is-official">
                            <BadgeCheck size={14} strokeWidth={2.4} aria-hidden="true" />
                            <span>Official Syntax</span>
                          </span>
                        </div>
                        <span className="sx-inst-hero-count">
                          {activeLessons.length} {activeLessons.length === 1 ? 'Lesson' : 'Lessons'} Left
                          {finishedLessons.length > 0 ? ` · ${finishedLessons.length} Finished` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="sx-inst-group-hero-foot">
                      {nextGroupCourse ? (
                        <Key
                          size="small"
                          width="words"
                          data-testid="group-primary-start"
                          onClick={() => {
                            const next = nextGroupSite ? getNextLessonForCourse(nextGroupSite) : null
                            handleOpenCourse(nextGroupCourse.id, { lessonId: next?.lessonId })
                          }}
                        >
                          <Play size={14} strokeWidth={2.5} aria-hidden="true" />
                          <span>{nextGroupCourse.completedLessons > 0 ? 'Continue' : 'Start'}</span>
                        </Key>
                      ) : (
                        <span className="sx-bundle-all-done-pill">
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                          <span>All Done</span>
                        </span>
                      )}

                      {activeLessons.length + finishedLessons.length > 0 && (
                        <div className="sx-bundle-progress-group">
                          <span className="sx-bundle-progress-bar" aria-hidden="true">
                            <span
                              className={`sx-bundle-progress-fill${activeLessons.length === 0 ? ' is-done' : ''}`}
                              style={{
                                width: `${Math.round(
                                  (finishedLessons.length / (activeLessons.length + finishedLessons.length)) * 100,
                                )}%`,
                              }}
                            />
                          </span>
                          <span className="sx-bundle-progress">
                            {finishedLessons.length} of {activeLessons.length + finishedLessons.length} Done
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {activeLessons.length === 0 && finishedLessons.length === 0 ? (
                    <div className="sx-v3-lib-empty" data-testid="library-nothing-found">
                      <h2>Nothing Called That</h2>
                      <Key size="small" width="words" tone="quiet" data-testid="library-clear-filter" onClick={clearAll}>
                        Clear Search
                      </Key>
                    </div>
                  ) : (
                    <>
                      {activeLessons.length === 0 ? (
                        <div className="sx-inst-all-done" data-testid="installed-all-finished">
                          <CheckCircle2 size={22} strokeWidth={2.2} aria-hidden="true" />
                          <span>All Finished</span>
                        </div>
                      ) : (
                        <div className="sx-inst-lesson-list" data-testid="library-installed-list">
                          {activeLessons.map(course => {
                            const site = siteById.get(course.id)
                            const isAi = site ? isAiMadeCourse(site, false) : false
                            return (
                              <InstalledLessonRow
                                key={course.id}
                                id={course.id}
                                name={course.name}
                                hue={course.hue}
                                done={course.completedLessons}
                                total={course.totalLessons}
                                isAi={isAi}
                                needsPreview={isAi && course.completedLessons === 0 && !hasPreviewedAiLesson(course.id)}
                                dark={dark}
                                onOpen={() => handleOpenCourse(course.id)}
                                onRemove={() => handleRemoveLesson(course)}
                                extra={
                                  site && (
                                    <Slot
                                      id="library.card.badge@1"
                                      model={{ course: badgeCourse(site) }}
                                      className="sx-v3-lib-badge-slot"
                                    />
                                  )
                                }
                              />
                            )
                          })}
                        </div>
                      )}

                      {/* Closed Finished folder at the bottom (R8) */}
                      {finishedLessons.length > 0 && (
                        <section className="sx-inst-finished-section" aria-label="Finished" data-testid="installed-finished-folder">
                          <button
                            type="button"
                            className="sx-key-choice sx-inst-finished-toggle"
                            aria-expanded={finishedFolderOpen || activeLessons.length === 0}
                            data-testid="installed-finished-toggle"
                            onClick={() => setFinishedFolderOpen(o => !o)}
                          >
                            <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
                            <span className="sx-inst-finished-label">Finished</span>
                            <span className="sx-inst-finished-count">{finishedLessons.length}</span>
                            <ChevronDown
                              size={16}
                              strokeWidth={2.2}
                              className={`sx-inst-chevron${finishedFolderOpen || activeLessons.length === 0 ? ' is-open' : ''}`}
                              aria-hidden="true"
                            />
                          </button>

                          {(finishedFolderOpen || activeLessons.length === 0) && (
                            <div className="sx-inst-finished-list" data-testid="installed-finished-list">
                              {finishedLessons.map(course => {
                                const site = siteById.get(course.id)
                                const isAi = site ? isAiMadeCourse(site, false) : false
                                const savedFb = feedbackMap[course.id] ?? readAiFeedback(course.id)
                                return (
                                  <FinishedLessonRow
                                    key={course.id}
                                    id={course.id}
                                    name={course.name}
                                    hue={course.hue}
                                    dark={dark}
                                    isAi={isAi}
                                    aiFeedback={savedFb}
                                    onAiFeedback={ans => recordAiFeedback(course.id, ans)}
                                    onReview={() => navigateToLesson(course.id, course.name)}
                                    onOpenCard={() => openAccoladesForCourse(course.id)}
                                  />
                                )
                              })}
                            </div>
                          )}
                        </section>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      )}

      <AccoladesSheet
        open={accoladesOpen}
        onClose={() => {
          setAccoladesOpen(false)
          setAccoladesCourseId(null)
        }}
        onNavigate={onNavigate}
        initialCourseId={accoladesCourseId}
        samplesOverride={samplesOverride}
      />

      <AiPreviewSheet
        course={previewTarget?.course ?? null}
        makerName={previewTarget?.makerName}
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        onStart={course => {
          setPreviewTarget(null)
          const next = getNextLessonForCourse(course)
          navigateToLesson(course.id, course.name, next.lessonId)
        }}
        onRemove={course => {
          setPreviewTarget(null)
          handleRemoveLesson(course)
        }}
        onEditInCreate={() => {
          setPreviewTarget(null)
          onNavigate('/create')
        }}
      />
    </div>
  )
}

/**
 * Active lesson row inside Everything / Subject (or numbered unfinished row in a Bundle).
 */
function InstalledLessonRow({
  id,
  name,
  hue,
  done,
  total,
  stepNumber,
  isAi,
  needsPreview,
  dark,
  onOpen,
  onRemove,
  extra,
}: {
  id: string
  name: string
  hue: CourseCoverHue
  done: number
  total: number
  stepNumber?: number
  isAi: boolean
  needsPreview: boolean
  dark: boolean
  onOpen: () => void
  onRemove?: () => void
  extra?: React.ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const started = done > 0 && done < total
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  const pair = COURSE_HUE_LINE_COLORS[hue]

  return (
    <div className="sx-inst-row-wrap">
      <button
        type="button"
        className={`sx-key-choice sx-inst-row${onRemove ? ' has-manage' : ''}`}
        data-testid="library-course-card"
        data-course-id={id}
        style={{ '--tile-hue-l': pair.light, '--tile-hue-d': pair.dark } as CSSProperties}
        onClick={onOpen}
      >
        {stepNumber !== undefined && (
          <span className="sx-inst-step-num" aria-hidden="true">
            {stepNumber}
          </span>
        )}
        <span className="sx-inst-row-thumb sx-course-tile-thumb" aria-hidden="true">
          <PixelSceneCanvas
            scene={sceneIdForCourse(id)}
            hue={hue as SyntaxHue}
            dark={dark}
            staticOnly={true}
            className="sx-course-pixel-canvas"
          />
        </span>
        <span className="sx-inst-row-copy">
          <span className="sx-inst-row-name sx-course-tile-name">{name}</span>
          <span className="sx-inst-row-meta-line">
            {started ? (
              <>
                <span className="sx-inst-mini-bar" aria-hidden="true">
                  <span className="sx-inst-mini-bar-fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="sx-inst-row-meta">
                  {done} of {total} Steps
                </span>
              </>
            ) : (
              <span className="sx-inst-row-meta">{total} Steps</span>
            )}
            {isAi && <span className="sx-ai-inline-word">Made With AI</span>}
          </span>
        </span>
        {extra}
        <span className="sx-inst-row-action">
          <span>{needsPreview ? 'Preview' : started ? 'Continue' : 'Start'}</span>
          <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
        </span>
      </button>

      {onRemove && (
        <div className="sx-inst-row-menu-host">
          <button
            ref={dotsRef}
            type="button"
            className="sx-inst-row-more"
            aria-label={`Manage ${name}`}
            aria-expanded={menuOpen}
            data-testid={`lesson-manage-${id}`}
            onClick={event => {
              event.stopPropagation()
              setMenuOpen(o => !o)
            }}
          >
            <MoreHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>

          {menuOpen && (
            <MenuPanel
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              anchorRef={dotsRef}
              ariaLabel={`Manage ${name}`}
              align="end"
              testId={`lesson-menu-${id}`}
            >
              <MenuItem
                icon={<ArrowUpRight size={15} strokeWidth={2} />}
                onSelect={() => {
                  setMenuOpen(false)
                  onOpen()
                }}
              >
                Open Lesson
              </MenuItem>
              <MenuItem
                icon={<Trash2 size={15} strokeWidth={2} />}
                danger={true}
                testId={`lesson-remove-${id}`}
                onSelect={() => {
                  setMenuOpen(false)
                  onRemove()
                }}
              >
                Remove From Installed
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Calm finished row (58px compact milestone inside a Bundle, or inside Finished folder).
 * Includes earned card thumbnail button and one-time "Was This Right?" for AI lessons (R14).
 */
function FinishedLessonRow({
  id,
  name,
  hue,
  stepNumber,
  dark,
  isAi,
  aiFeedback,
  onAiFeedback,
  onReview,
  onOpenCard,
}: {
  id: string
  name: string
  hue: CourseCoverHue
  stepNumber?: number
  dark: boolean
  isAi: boolean
  aiFeedback: 'yes' | 'no' | null
  onAiFeedback: (answer: 'yes' | 'no') => void
  onReview: () => void
  onOpenCard: () => void
}) {
  return (
    <div className="sx-inst-done-row" data-testid={`finished-row-${id}`}>
      <button
        type="button"
        className="sx-inst-done-main"
        onClick={onReview}
      >
        <span className="sx-inst-done-check" aria-hidden="true">
          <Check size={13} strokeWidth={3} />
        </span>
        {stepNumber !== undefined && (
          <span className="sx-inst-done-num">{stepNumber}.</span>
        )}
        <span className="sx-inst-done-name">{name}</span>
        <span className="sx-inst-done-review">Review</span>
      </button>

      {isAi && (
        <div className="sx-ai-feedback-inline" data-testid={`ai-feedback-${id}`}>
          {aiFeedback ? (
            <span className="sx-ai-feedback-sent">Thanks</span>
          ) : (
            <>
              <span className="sx-ai-feedback-q">Was This Right?</span>
              <button
                type="button"
                className="sx-ai-fb-btn"
                aria-label="Yes, this lesson was right"
                data-testid={`ai-feedback-yes-${id}`}
                onClick={() => onAiFeedback('yes')}
              >
                <Check size={13} strokeWidth={2.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sx-ai-fb-btn"
                aria-label="No, this lesson was not right"
                data-testid={`ai-feedback-no-${id}`}
                onClick={() => onAiFeedback('no')}
              >
                <X size={13} strokeWidth={2.8} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="sx-inst-card-thumb"
        title="View Earned Card"
        aria-label={`View earned card for ${name}`}
        data-testid={`view-card-${id}`}
        onClick={onOpenCard}
      >
        <PixelSceneCanvas
          scene={sceneIdForCourse(id)}
          hue={hue as SyntaxHue}
          dark={dark}
          portrait={true}
          staticOnly={true}
          className="sx-course-pixel-canvas"
        />
      </button>
    </div>
  )
}

/**
 * Bundle Detail Pane (AGREED.md section 4, R7, R8, R14):
 * - Prominent 56px maker face, maker name, Official / Community / Made With AI in words,
 *   Start or Continue primary button, and progress bar.
 * - Numbered lesson sequence: finished rows shrink to 58px compact milestones inline;
 *   unfinished rows stand tall with Preview (for AI) or Start / Continue.
 */
function BundleDetailPane({
  bundle,
  siteById,
  allKnownById,
  query,
  dark,
  feedbackMap,
  onOpenLesson,
  onOpenCard,
  onEditInCreate,
  onAiFeedback,
}: {
  bundle: DemoBundle
  siteById: ReadonlyMap<string, SiteCourse>
  allKnownById: ReadonlyMap<string, SiteCourse>
  query: string
  dark: boolean
  feedbackMap: Record<string, 'yes' | 'no'>
  onOpenLesson: (courseId: string, lessonId?: string) => void
  onOpenCard: (courseId: string) => void
  onEditInCreate: () => void
  onAiFeedback: (courseId: string, answer: 'yes' | 'no') => void
}) {
  const maker = getDemoTeacher(bundle.makerId)
  const pair = COURSE_HUE_LINE_COLORS[bundle.colour]
  const isAiBundle = bundle.standing === 'ai'
  const standingText = bundleStandingLabel(bundle.standing)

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

  const completedCount = courses.filter(c => isCourseFinished(finishedLessonCount(c), c.lessons.length)).length
  const nextCourse = courses.find(c => !isCourseFinished(finishedLessonCount(c), c.lessons.length)) ?? null
  const allDone = courses.length > 0 && completedCount >= courses.length
  const pct = courses.length > 0 ? Math.round((completedCount / courses.length) * 100) : 0

  return (
    <div
      className="sx-bundle-pane"
      data-testid={`bundle-pane-${bundle.id}`}
      style={{ '--bnd-l': pair.light, '--bnd-d': pair.dark } as CSSProperties}
    >
      <div className="sx-bundle-hero">
        <div className="sx-bundle-maker-row">
          <TeacherAvatar avatar={maker.avatar} name={maker.name} size={52} />
          <div className="sx-bundle-maker-copy">
            <div className="sx-bundle-maker-line">
              <span className="sx-bundle-maker-name">{maker.name}</span>
              <span className={`sx-bundle-standing-pill is-${bundle.standing}`} data-testid="bundle-standing-pill">
                {bundle.standing === 'official' && <BadgeCheck size={14} strokeWidth={2.4} aria-hidden="true" />}
                {bundle.standing === 'community' && <Users size={13} strokeWidth={2.3} aria-hidden="true" />}
                <span>
                  {bundle.standing === 'official' ? 'Official · Study Academy' : standingText}
                </span>
              </span>
            </div>
            <span className="sx-bundle-sub">
              Bundle · {courses.length} {courses.length === 1 ? 'Lesson' : 'Lessons'}
            </span>
          </div>
        </div>

        <h2 className="sx-bundle-title">{bundle.name}</h2>

        <div className="sx-bundle-foot">
          {nextCourse ? (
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
              <span>{completedCount > 0 ? 'Continue' : 'Start'}</span>
            </Key>
          ) : (
            <span className="sx-bundle-all-done-pill">
              <Check size={14} strokeWidth={3} aria-hidden="true" />
              <span>All Done</span>
            </span>
          )}

          {isAiBundle && (
            <Key size="small" width="words" tone="quiet" onClick={onEditInCreate}>
              <Pencil size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Change It in Create</span>
            </Key>
          )}

          <div className="sx-bundle-progress-group">
            <span className="sx-bundle-progress-bar" aria-hidden="true">
              <span className={`sx-bundle-progress-fill${allDone ? ' is-done' : ''}`} style={{ width: `${pct}%` }} />
            </span>
            <span className="sx-bundle-progress">
              {completedCount} of {courses.length} Done
            </span>
          </div>
        </div>
      </div>

      {/* Numbered sequence: finished rows shrink to 58px inline (R8); unfinished stand tall */}
      <div className="sx-inst-lesson-list" data-testid="bundle-lesson-list">
        {courses.map((course, idx) => {
          const done = finishedLessonCount(course)
          const total = course.lessons.length
          const finished = isCourseFinished(done, total)
          const isAi = isAiMadeCourse(course, isAiBundle)

          if (finished) {
            return (
              <FinishedLessonRow
                key={course.id}
                id={course.id}
                name={course.name}
                hue={course.cover.hue}
                stepNumber={idx + 1}
                dark={dark}
                isAi={isAi}
                aiFeedback={feedbackMap[course.id] ?? readAiFeedback(course.id)}
                onAiFeedback={ans => onAiFeedback(course.id, ans)}
                onReview={() => onOpenLesson(course.id)}
                onOpenCard={() => onOpenCard(course.id)}
              />
            )
          }

          return (
            <InstalledLessonRow
              key={course.id}
              id={course.id}
              name={course.name}
              hue={course.cover.hue}
              done={done}
              total={total}
              stepNumber={idx + 1}
              isAi={isAi}
              needsPreview={isAi && done === 0 && !hasPreviewedAiLesson(course.id)}
              dark={dark}
              onOpen={() => onOpenLesson(course.id)}
            />
          )
        })}
      </div>
    </div>
  )
}
