import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Eye,
  EyeOff,
  Home as HomeIcon,
  LayoutGrid,
  Monitor,
  Moon,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { CourseCard3D } from './CourseCard3D'
import {
  EXAMPLE_SCHOOL,
  INITIAL_CLASSES,
  INITIAL_COURSES,
  getCourseProgressState,
  sortCourses,
  type ProgressFilter,
  type ProtoCourse,
  type SortOrder,
} from './data'
import { PixelEmblem } from './pixelArt'

type ViewMode = 'classes' | 'full-library'
type ClassLayoutMode = 'topics' | 'all'
type ViewportPreview = 'desk' | 'phone'

const SORT_LABELS: Record<SortOrder, string> = {
  active: 'In Progress First',
  recent: 'Recently Opened',
  title: 'Title',
  class: 'Class',
}

const PROGRESS_TABS: ReadonlyArray<{ id: ProgressFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'not-started', label: 'Not Started' },
  { id: 'finished', label: 'Finished' },
]

interface ToastNotice {
  id: number
  text: string
  undoCourseId?: string
}

export function App() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.dataset.theme === 'dark'
  })
  const [viewport, setViewport] = useState<ViewportPreview>('desk')
  const [joinedSchool, setJoinedSchool] = useState<boolean>(true)
  const [viewMode, setViewMode] = useState<ViewMode>('classes')
  const [activeClassId, setActiveClassId] = useState<string>(INITIAL_CLASSES[0]!.id)
  const [classLayout, setClassLayout] = useState<ClassLayoutMode>('topics')

  const [courses, setCourses] = useState<ProtoCourse[]>(INITIAL_COURSES)
  const [completedWorkIds, setCompletedWorkIds] = useState<string[]>([])

  const [hideCompleted, setHideCompleted] = useState<boolean>(false)
  const [sortOrder, setSortOrder] = useState<SortOrder>('active')
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all')
  const [libraryClassFilter, setLibraryClassFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [sortMenuOpen, setSortMenuOpen] = useState<boolean>(false)
  const [toast, setToast] = useState<ToastNotice | null>(null)

  const sortMenuRef = useRef<HTMLDivElement>(null)
  const toastTimerRef = useRef<number | null>(null)

  // Sync theme attribute on document root
  useEffect(() => {
    const theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('syntax.libv2.proto01.theme', theme)
    } catch {
      // ignore storage errors
    }
  }, [dark])

  // Close sort popover on outside click or Escape
  useEffect(() => {
    if (!sortMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortMenuOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [sortMenuOpen])

  const showToast = (text: string, undoCourseId?: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToast({ id: Date.now(), text, undoCourseId })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 4200)
  }

  const activeClass = useMemo(
    () => INITIAL_CLASSES.find(c => c.id === activeClassId) ?? INITIAL_CLASSES[0]!,
    [activeClassId],
  )

  const effectiveView: ViewMode = joinedSchool ? viewMode : 'full-library'

  // Active courses exclude single-assignment courses that have been completed (they go away when done)
  const activePool = useMemo(
    () => courses.filter(c => !completedWorkIds.includes(c.id)),
    [courses, completedWorkIds],
  )

  const matchesQuery = (c: ProtoCourse) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    const cls = INITIAL_CLASSES.find(cl => cl.id === c.classId)
    return (
      c.name.toLowerCase().includes(q) ||
      c.topic.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      (cls?.name.toLowerCase().includes(q) ?? false)
    )
  }

  // Courses for the currently selected Class
  const classCoursesRaw = useMemo(
    () => activePool.filter(c => c.classId === activeClass.id && matchesQuery(c)),
    [activePool, activeClass.id, searchQuery],
  )

  const classCompletedCount = useMemo(
    () => classCoursesRaw.filter(c => getCourseProgressState(c) === 'finished').length,
    [classCoursesRaw],
  )

  const classCoursesVisible = useMemo(() => {
    const filtered = hideCompleted
      ? classCoursesRaw.filter(c => getCourseProgressState(c) !== 'finished')
      : classCoursesRaw
    return sortCourses(filtered, sortOrder === 'class' ? 'active' : sortOrder, INITIAL_CLASSES)
  }, [classCoursesRaw, hideCompleted, sortOrder])

  const classPinnedCourses = useMemo(
    () => classCoursesVisible.filter(c => c.pinned),
    [classCoursesVisible],
  )

  const classTopicGroups = useMemo(() => {
    const unpinned = classCoursesVisible.filter(c => !c.pinned)
    return activeClass.topics
      .map(topic => ({
        topic,
        items: unpinned.filter(c => c.topic === topic),
      }))
      .filter(group => group.items.length > 0)
  }, [classCoursesVisible, activeClass.topics])

  // Courses for the School's Full Library (or personal Library before joining)
  const libraryBase = useMemo(() => {
    return activePool.filter(c => {
      if (!matchesQuery(c)) return false
      if (joinedSchool && libraryClassFilter !== 'all') {
        if (libraryClassFilter === 'school') {
          if (c.classId !== null) return false
        } else if (c.classId !== libraryClassFilter) {
          return false
        }
      }
      return true
    })
  }, [activePool, searchQuery, joinedSchool, libraryClassFilter])

  const libraryCompletedCount = useMemo(
    () => libraryBase.filter(c => getCourseProgressState(c) === 'finished').length,
    [libraryBase],
  )

  const libraryCoursesVisible = useMemo(() => {
    const filtered = libraryBase.filter(c => {
      const st = getCourseProgressState(c)
      if (hideCompleted && st === 'finished') return false
      if (progressFilter !== 'all' && st !== progressFilter) return false
      return true
    })
    return sortCourses(filtered, sortOrder, INITIAL_CLASSES)
  }, [libraryBase, hideCompleted, progressFilter, sortOrder])

  const handleTogglePin = (courseId: string) => {
    setCourses(prev =>
      prev.map(c => (c.id === courseId ? { ...c, pinned: !c.pinned } : c)),
    )
    const target = courses.find(c => c.id === courseId)
    if (target) {
      showToast(target.pinned ? `Unpinned ${target.name}` : `Pinned ${target.name} First`)
    }
  }

  const handleCompleteDemo = (courseId: string) => {
    const target = courses.find(c => c.id === courseId)
    if (!target) return

    if (target.singleAssignment) {
      // Single-assignment courses vanish cleanly when finished
      setCompletedWorkIds(prev => [...prev, courseId])
      showToast(`${target.name} Finished and Tucked Away`, courseId)
      return
    }

    // Regular courses turn shiny and earned!
    setCourses(prev =>
      prev.map(c =>
        c.id === courseId
          ? {
              ...c,
              completedLessons: c.totalLessons,
              earnedDate: 'Earned Just Now',
              lastOpenedHoursAgo: 0,
            }
          : c,
      ),
    )
    showToast(`${target.name} Earned`)
  }

  const handleUndoAssignment = (courseId: string) => {
    setCompletedWorkIds(prev => prev.filter(id => id !== courseId))
    setToast(null)
  }

  const handleOpenCourse = (course: ProtoCourse) => {
    showToast(`Opened ${course.name}`)
  }

  const handleJoinSchoolToggle = (nextJoined: boolean) => {
    setJoinedSchool(nextJoined)
    if (nextJoined) {
      setViewMode('classes')
      showToast('Joined Example Academy')
    } else {
      setViewMode('full-library')
      setLibraryClassFilter('all')
    }
  }

  const handleResetDemo = () => {
    setCourses(INITIAL_COURSES)
    setCompletedWorkIds([])
    setHideCompleted(false)
    setProgressFilter('all')
    setLibraryClassFilter('all')
    setSortOrder('active')
    setSearchQuery('')
    setJoinedSchool(true)
    setViewMode('classes')
    setActiveClassId(INITIAL_CLASSES[0]!.id)
    setClassLayout('topics')
    showToast('Prototype Reset')
  }

  const primaryTabLabel = joinedSchool ? 'Classes' : 'Library'
  const availableSortOptions: SortOrder[] =
    effectiveView === 'full-library' && joinedSchool
      ? ['active', 'recent', 'title', 'class']
      : ['active', 'recent', 'title']

  const renderAppSurface = (isPhoneFrame: boolean) => (
    <div className={`pv-shell${isPhoneFrame ? ' is-phone-frame' : ''}`}>
      {/* ================= DESKTOP TOP BAR ================= */}
      <header className="pv-desk-bar">
        <div className="pv-desk-bar-inner">
          <div className="pv-desk-left">
            <span className="pv-wordmark">Syntax</span>

            <nav className="sx-capsule pv-main-capsule" aria-label="Main">
              <div className="sx-capsule-track">
                <button
                  type="button"
                  className="sx-capsule-item"
                  onClick={() => showToast('Home Screen (Prototype Focuses on Library and Classes)')}
                >
                  <span className="sx-capsule-label">Home</span>
                </button>
                <button
                  type="button"
                  className="sx-capsule-item pv-morph-tab"
                  aria-current="page"
                  onClick={() => {
                    if (joinedSchool) setViewMode('classes')
                  }}
                >
                  <motion.span
                    layoutId="main-nav-pill"
                    className="sx-capsule-pill"
                    data-place="inside"
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                  <span className="sx-capsule-label pv-tab-morph-label">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={primaryTabLabel}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                      >
                        {primaryTabLabel}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </button>
              </div>
            </nav>
          </div>

          <div className="pv-desk-right">
            <label className="pv-search-box">
              <Search size={15} strokeWidth={2} className="pv-search-icon" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={
                  effectiveView === 'classes'
                    ? `Search ${activeClass.name}`
                    : 'Search Library'
                }
                aria-label="Search courses"
              />
            </label>

            <button
              type="button"
              className="pv-create-pill sx-pressable"
              onClick={() => showToast('Syntax Create Opens Here')}
            >
              <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Create</span>
            </button>

            <button
              type="button"
              className="pv-icon-circle sx-pressable"
              aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              onClick={() => setDark(d => !d)}
            >
              {dark ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </header>

      {/* ================= PHONE TOP BAR ================= */}
      <header className="pv-phone-bar">
        {joinedSchool && effectiveView === 'full-library' ? (
          <button
            type="button"
            className="pv-phone-back sx-pressable"
            onClick={() => setViewMode('classes')}
          >
            <ArrowLeft size={17} strokeWidth={2} aria-hidden="true" />
            <span>Classes</span>
          </button>
        ) : (
          <span className="pv-wordmark is-compact">Syntax</span>
        )}

        <div className="pv-phone-bar-right">
          <button
            type="button"
            className="pv-icon-circle is-small sx-pressable"
            aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={() => setDark(d => !d)}
          >
            {dark ? <Sun size={15} strokeWidth={2} /> : <Moon size={15} strokeWidth={2} />}
          </button>
        </div>
      </header>

      {/* ================= MAIN STAGE ================= */}
      <main className="pv-main">
        <LayoutGroup id={isPhoneFrame ? 'phone-stage' : 'desk-stage'}>
          {/* ---------- TOP HEADER MORPH: CLASSES vs FULL LIBRARY ---------- */}
          <AnimatePresence mode="wait" initial={false}>
            {effectiveView === 'classes' ? (
              <motion.section
                key="header-classes"
                className="pv-stage-header"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <div className="pv-school-row">
                  <div className="pv-school-identity">
                    <PixelEmblem kind={EXAMPLE_SCHOOL.emblem} size={20} dark={dark} />
                    <span className="pv-school-name">{EXAMPLE_SCHOOL.name}</span>
                    <span className="pv-dot-sep pv-desk-inline" aria-hidden="true">·</span>
                    <span className="pv-teacher-name pv-desk-inline">{activeClass.teacher}</span>
                  </div>

                  <button
                    type="button"
                    className="pv-portal-btn pv-portal-phone-only sx-pressable"
                    onClick={() => setViewMode('full-library')}
                  >
                    <LayoutGrid size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Full Library</span>
                    <span className="pv-count-chip">{activePool.length}</span>
                  </button>
                </div>

                {/* Class Switcher Row with real animated pixel community symbols + Full Library portal */}
                <div className="pv-class-hero-row">
                  <div className="pv-class-switcher-row">
                    <div className="pv-class-pills" role="tablist" aria-label="Your Classes">
                      {INITIAL_CLASSES.map(cls => {
                        const isActive = cls.id === activeClass.id
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={`pv-class-pill${isActive ? ' is-active' : ''}`}
                            onClick={() => setActiveClassId(cls.id)}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="active-class-bg"
                                className="pv-class-pill-bg"
                                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                              />
                            )}
                            <span className="pv-class-pill-inner">
                              <PixelEmblem kind={cls.symbol} size={24} dark={dark} />
                              <span className="pv-class-pill-title">{cls.name}</span>
                            </span>
                          </button>
                        )
                      })}

                      <button
                        type="button"
                        className="pv-add-class-btn sx-pressable"
                        onClick={() => showToast('Add a Class Opens in Piece 3')}
                      >
                        <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
                        <span>Add a Class</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="pv-portal-btn pv-portal-desk-only sx-pressable"
                    onClick={() => setViewMode('full-library')}
                  >
                    <LayoutGrid size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Full Library</span>
                    <span className="pv-count-chip">{activePool.length}</span>
                  </button>
                </div>
              </motion.section>
            ) : (
              <motion.section
                key="header-library"
                className="pv-stage-header"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <div className="pv-lib-title-row">
                  {joinedSchool && (
                    <button
                      type="button"
                      className="pv-back-bubble sx-pressable"
                      onClick={() => setViewMode('classes')}
                    >
                      <ArrowLeft size={16} strokeWidth={2.1} aria-hidden="true" />
                      <span>Classes</span>
                    </button>
                  )}

                  <div className="pv-lib-heading">
                    {joinedSchool && (
                      <PixelEmblem kind={EXAMPLE_SCHOOL.emblem} size={26} dark={dark} />
                    )}
                    <h1 className="pv-page-title">
                      {joinedSchool ? `${EXAMPLE_SCHOOL.name} Library` : 'Library'}
                    </h1>
                    <span className="pv-count-pill">{libraryCoursesVisible.length} Courses</span>
                  </div>

                  {!joinedSchool && (
                    <button
                      type="button"
                      className="pv-join-school-cta sx-pressable"
                      onClick={() => handleJoinSchoolToggle(true)}
                    >
                      <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                      <span>Join Example Academy</span>
                    </button>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ---------- CONTROLS BAR (CALM, BALANCED ROWS) ---------- */}
          <div className="pv-controls-stack">
            <div className="pv-controls-bar">
              {effectiveView === 'classes' ? (
                <div className="sx-capsule pv-sub-capsule" role="tablist" aria-label="Class View">
                  <div className="sx-capsule-track">
                    {(
                      [
                        { id: 'topics', label: 'Topics' },
                        { id: 'all', label: 'All Courses' },
                      ] as const
                    ).map(opt => {
                      const active = classLayout === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className="sx-capsule-item"
                          onClick={() => setClassLayout(opt.id)}
                        >
                          {active && (
                            <motion.span
                              layoutId="class-layout-pill"
                              className="sx-capsule-pill"
                              data-place="inside"
                              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            />
                          )}
                          <span className="sx-capsule-label">{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="sx-capsule pv-sub-capsule" role="tablist" aria-label="Progress Filter">
                  <div className="sx-capsule-track">
                    {PROGRESS_TABS.map(tab => {
                      const active = progressFilter === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className="sx-capsule-item"
                          onClick={() => {
                            setProgressFilter(tab.id)
                            if (tab.id === 'finished') setHideCompleted(false)
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="lib-progress-pill"
                              className="sx-capsule-pill"
                              data-place="inside"
                              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            />
                          )}
                          <span className="sx-capsule-label">{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="pv-controls-right">
                <button
                  type="button"
                  className={`pv-toggle-btn sx-pressable${hideCompleted ? ' is-active' : ''}`}
                  aria-pressed={hideCompleted}
                  onClick={() => {
                    const next = !hideCompleted
                    setHideCompleted(next)
                    if (next && progressFilter === 'finished') {
                      setProgressFilter('all')
                    }
                  }}
                >
                  {hideCompleted ? (
                    <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Eye size={15} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>Hide Completed</span>
                </button>

                <div className="pv-sort-wrap" ref={sortMenuRef}>
                  <button
                    type="button"
                    className="pv-sort-btn sx-pressable"
                    aria-expanded={sortMenuOpen}
                    onClick={() => setSortMenuOpen(o => !o)}
                  >
                    <ArrowUpDown size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{SORT_LABELS[sortOrder]}</span>
                  </button>

                  <AnimatePresence>
                    {sortMenuOpen && (
                      <motion.div
                        className="pv-sort-menu"
                        role="menu"
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
                      >
                        <div className="pv-sort-menu-label">Sort By</div>
                        {availableSortOptions.map(opt => (
                          <button
                            key={opt}
                            type="button"
                            role="menuitemradio"
                            aria-checked={sortOrder === opt}
                            className={`pv-sort-option${sortOrder === opt ? ' is-selected' : ''}`}
                            onClick={() => {
                              setSortOrder(opt)
                              setSortMenuOpen(false)
                            }}
                          >
                            <span>{SORT_LABELS[opt]}</span>
                            {sortOrder === opt && <Check size={14} strokeWidth={2.4} />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {effectiveView === 'full-library' && joinedSchool && (
              <div className="pv-class-filter-chips" aria-label="Filter by Class">
                {[
                  { id: 'all', label: 'All Classes' },
                  ...INITIAL_CLASSES.map(c => ({ id: c.id, label: c.name })),
                  { id: 'school', label: 'School Collection' },
                ].map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    className={`pv-chip sx-pressable${libraryClassFilter === chip.id ? ' is-active' : ''}`}
                    onClick={() => setLibraryClassFilter(chip.id)}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quiet reversible banner when completed courses are hidden */}
          <AnimatePresence>
            {hideCompleted &&
              (effectiveView === 'classes' ? classCompletedCount : libraryCompletedCount) > 0 && (
                <motion.div
                  className="pv-hidden-banner"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <span>
                    {effectiveView === 'classes' ? classCompletedCount : libraryCompletedCount}{' '}
                    {(effectiveView === 'classes' ? classCompletedCount : libraryCompletedCount) === 1
                      ? 'Completed Course'
                      : 'Completed Courses'}{' '}
                    Hidden
                  </span>
                  <button
                    type="button"
                    className="pv-hidden-banner-link"
                    onClick={() => setHideCompleted(false)}
                  >
                    Show Completed
                  </button>
                </motion.div>
              )}
          </AnimatePresence>

          {/* ================= CONTENT COLLECTION ================= */}
          {effectiveView === 'classes' && classLayout === 'topics' ? (
            <div className="pv-topics-stack">
              {/* Pinned Items First */}
              <AnimatePresence>
                {classPinnedCourses.length > 0 && (
                  <motion.section
                    key="section-pinned"
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pv-topic-group"
                  >
                    <header className="pv-topic-header">
                      <Pin size={13} strokeWidth={2.2} className="pv-topic-pin-icon" aria-hidden="true" />
                      <h2 className="pv-topic-title">Pinned</h2>
                      <span className="pv-topic-count">{classPinnedCourses.length}</span>
                    </header>
                    <ul className="pv-album-grid" role="list">
                      {classPinnedCourses.map(course => (
                        <CourseCard3D
                          key={course.id}
                          course={course}
                          courseClass={activeClass}
                          dark={dark}
                          onTogglePin={handleTogglePin}
                          onCompleteDemo={handleCompleteDemo}
                          onOpenCourse={handleOpenCourse}
                        />
                      ))}
                    </ul>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Calm Topic Shelves (NOT a Stream) */}
              {classTopicGroups.map(group => (
                <motion.section key={`${activeClass.id}-${group.topic}`} layout className="pv-topic-group">
                  <header className="pv-topic-header">
                    <h2 className="pv-topic-title">{group.topic}</h2>
                    <span className="pv-topic-count">{group.items.length}</span>
                  </header>
                  <ul className="pv-album-grid" role="list">
                    {group.items.map(course => (
                      <CourseCard3D
                        key={course.id}
                        course={course}
                        courseClass={activeClass}
                        dark={dark}
                        onTogglePin={handleTogglePin}
                        onCompleteDemo={handleCompleteDemo}
                        onOpenCourse={handleOpenCourse}
                      />
                    ))}
                  </ul>
                </motion.section>
              ))}

              {/* Create Bridge at the end of the Class */}
              <motion.section layout className="pv-topic-group">
                <ul className="pv-album-grid" role="list">
                  <li className="pv-card-slot">
                    <button
                      type="button"
                      className="pv-make-tile sx-pressable"
                      onClick={() => showToast(`Create a Course for ${activeClass.name}`)}
                    >
                      <span className="pv-make-cover" aria-hidden="true">
                        <span className="pv-make-plus">
                          <Plus size={22} strokeWidth={2.4} />
                        </span>
                      </span>
                      <span className="pv-card-title">Make Your Own Course</span>
                      <span className="pv-card-meta">For {activeClass.name}</span>
                    </button>
                  </li>
                </ul>
              </motion.section>
            </div>
          ) : (
            /* Flat Even Album Grid (Full School Library OR Class All Courses) */
            <ul className="pv-album-grid" role="list">
              {(effectiveView === 'classes' ? classCoursesVisible : libraryCoursesVisible).map(
                course => {
                  const cls = INITIAL_CLASSES.find(c => c.id === course.classId) ?? null
                  return (
                    <CourseCard3D
                      key={course.id}
                      course={course}
                      courseClass={cls}
                      dark={dark}
                      showClassLabel={effectiveView === 'full-library' && joinedSchool}
                      onTogglePin={handleTogglePin}
                      onCompleteDemo={handleCompleteDemo}
                      onOpenCourse={handleOpenCourse}
                    />
                  )
                },
              )}

              {searchQuery.trim().length === 0 && (
                <li className="pv-card-slot">
                  <button
                    type="button"
                    className="pv-make-tile sx-pressable"
                    onClick={() => showToast('Open Syntax Create')}
                  >
                    <span className="pv-make-cover" aria-hidden="true">
                      <span className="pv-make-plus">
                        <Plus size={22} strokeWidth={2.4} />
                      </span>
                    </span>
                    <span className="pv-card-title">Make Your Own Course</span>
                    <span className="pv-card-meta">With Syntax Create</span>
                  </button>
                </li>
              )}
            </ul>
          )}

          {effectiveView === 'full-library' && libraryCoursesVisible.length === 0 && (
            <div className="pv-empty-note">
              <p className="pv-empty-title">No Courses Match This View</p>
              <button
                type="button"
                className="pv-chip is-active"
                onClick={() => {
                  setSearchQuery('')
                  setProgressFilter('all')
                  setLibraryClassFilter('all')
                  setHideCompleted(false)
                }}
              >
                Show All Courses
              </button>
            </div>
          )}
        </LayoutGroup>
      </main>

      {/* ================= PHONE BOTTOM DOCK ================= */}
      <div className="pv-phone-dock-wrap">
        <nav className="pv-phone-dock" aria-label="Main">
          <button
            type="button"
            className="pv-phone-tab"
            onClick={() => showToast('Home Screen')}
          >
            <HomeIcon size={19} strokeWidth={1.9} />
            <span>Home</span>
          </button>

          <button
            type="button"
            className="pv-phone-tab is-active"
            aria-current="page"
            onClick={() => {
              if (joinedSchool) setViewMode('classes')
            }}
          >
            <LayoutGrid size={19} strokeWidth={2.1} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={primaryTabLabel}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                {primaryTabLabel}
              </motion.span>
            </AnimatePresence>
          </button>

          <button
            type="button"
            className="pv-phone-tab"
            onClick={() => showToast('Profile Screen')}
          >
            <User size={19} strokeWidth={1.9} />
            <span>Profile</span>
          </button>
        </nav>
      </div>

      {/* ================= CALM ACTION TOAST ================= */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="pv-toast"
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <span>{toast.text}</span>
            {toast.undoCourseId && (
              <button
                type="button"
                className="pv-toast-undo"
                onClick={() => handleUndoAssignment(toast.undoCourseId!)}
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <MotionConfig reducedMotion="user">
      <div className={`pv-root${viewport === 'phone' ? ' is-phone-stage' : ''}`}>
        {viewport === 'phone' ? (
          <div className="pv-phone-device-stage">
            <div className="pv-phone-bezel">
              <div className="pv-phone-notch" aria-hidden="true" />
              <div className="pv-phone-screen">{renderAppSurface(true)}</div>
            </div>
          </div>
        ) : (
          renderAppSurface(false)
        )}

        {/* Compact Prototype Controls Bar for Planners */}
        <aside className="pv-proto-bar" aria-label="Prototype Controls">
          <span className="pv-proto-badge">Proto 01</span>

          <button
            type="button"
            className={`pv-proto-btn${joinedSchool ? ' is-on' : ''}`}
            onClick={() => handleJoinSchoolToggle(!joinedSchool)}
            title="Watch Library Become Classes"
          >
            {joinedSchool ? 'In School (Classes)' : 'Before School (Library)'}
          </button>

          <button
            type="button"
            className="pv-proto-btn pv-proto-theme-btn"
            onClick={() => setDark(d => !d)}
          >
            {dark ? <Sun size={13} /> : <Moon size={13} />}
            <span>{dark ? 'Dark' : 'Light'}</span>
          </button>

          <button
            type="button"
            className="pv-proto-btn pv-proto-desk-only"
            onClick={() => setViewport(v => (v === 'desk' ? 'phone' : 'desk'))}
          >
            {viewport === 'desk' ? <Smartphone size={13} /> : <Monitor size={13} />}
            <span>{viewport === 'desk' ? 'Phone View' : 'Desk View'}</span>
          </button>

          <button
            type="button"
            className="pv-proto-btn"
            onClick={handleResetDemo}
            title="Reset Demo State"
          >
            <RotateCcw size={13} />
          </button>
        </aside>
      </div>
    </MotionConfig>
  )
}
