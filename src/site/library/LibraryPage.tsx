import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useLocation } from 'wouter'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { finishedLessonCount, officialCourses, useSiteCourses, type SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { MenuPanel } from '../ui/menu'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { installOfficialCourseById } from '../v3/installCourse'
import type { LibraryCourse } from './libraryModel'
import type { LibraryLoadStatus } from './libraryData'
import { Slot } from '../slots/Part'
import './library.css'

/** Letters only: case and accents do not matter when searching. */
function foldWords(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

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
  onNotice?: (message: string) => void
}

type LibraryView = 'installed' | 'all'

const LIBRARY_TABS: readonly CapsuleChoice<LibraryView>[] = [
  { value: 'installed', label: 'Installed' },
  { value: 'all', label: 'All Courses' },
]

const TOPIC_ORDER = ['Math', 'Science', 'Computing', 'Data', 'General'] as const

function topicOf(course: SiteCourse): string {
  const s = course.subject?.trim()
  return s || 'General'
}

/**
 * Others and the Library (EXPERIENCE.md section 6, commit 21bd1886).
 * Same page for both /others (With My School) and /library (On My Own).
 * - Small centred switch: Installed and All Courses
 * - All Courses laid out as shelves by topic with 3D course buttons, pixel pictures, and Add
 * - Top-right Search icon opening in place into a compact "Search Library" field
 * - One quiet Filter 3D button (Topic, Hide Finished), never a wall of chips
 */
export function LibraryPage({
  searchValue,
  onSearchChange,
  onNavigate,
  samplesOverride,
  onNotice,
}: LibraryPageProps) {
  const [location] = useLocation()
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const { courses: installedCourses } = useSiteCourses({ samples: samplesOverride })
  const allOfficial = useMemo(() => officialCourses(), [])

  const isOthers = location.split('?')[0] === '/others'
  const [view, setView] = useState<LibraryView>('installed')
  const [searchOpen, setSearchOpen] = useState(Boolean(searchValue))
  const [localQuery, setLocalQuery] = useState(searchValue)
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)
  const [hideFinished, setHideFinished] = useState(false)
  const [installRev, setInstallRev] = useState(0)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const filterBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setLocalQuery(searchValue)
    if (searchValue) setSearchOpen(true)
  }, [searchValue])

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus())
    }
  }, [searchOpen])

  const installedIds = useMemo(() => {
    void installRev
    return new Set(installedCourses.map(c => c.id))
  }, [installedCourses, installRev])

  const installedById = useMemo(
    () => new Map(installedCourses.map(c => [c.id, c])),
    [installedCourses],
  )

  const normalizedQuery = foldWords(localQuery.trim())

  const availableTopics = useMemo(() => {
    const source = view === 'installed' ? installedCourses : allOfficial
    const found = new Set(source.map(topicOf))
    const ordered: string[] = []
    for (const t of TOPIC_ORDER) {
      if (found.has(t)) ordered.push(t)
    }
    for (const t of found) {
      if (!ordered.includes(t)) ordered.push(t)
    }
    return ordered
  }, [view, installedCourses, allOfficial])

  const matchesFilters = (course: SiteCourse): boolean => {
    const live = installedById.get(course.id) ?? course
    if (hideFinished) {
      const done = finishedLessonCount(live)
      if (live.lessons.length > 0 && done >= live.lessons.length) return false
    }
    if (selectedTopic && topicOf(live) !== selectedTopic) return false
    if (normalizedQuery) {
      const hay = foldWords(`${live.name} ${live.subject ?? ''} ${live.quietLine ?? ''}`)
      if (!hay.includes(normalizedQuery)) return false
    }
    return true
  }

  const filteredInstalled = useMemo(
    () => installedCourses.filter(matchesFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [installedCourses, selectedTopic, hideFinished, normalizedQuery, installedById],
  )

  const shelvesByTopic = useMemo(() => {
    const map = new Map<string, SiteCourse[]>()
    for (const course of allOfficial) {
      if (!matchesFilters(course)) continue
      const t = topicOf(course)
      const list = map.get(t) ?? []
      list.push(course)
      map.set(t, list)
    }
    const ordered: Array<{ topic: string; courses: SiteCourse[] }> = []
    for (const t of TOPIC_ORDER) {
      const list = map.get(t)
      if (list && list.length > 0) ordered.push({ topic: t, courses: list })
    }
    for (const [t, list] of map.entries()) {
      if (!TOPIC_ORDER.includes(t as (typeof TOPIC_ORDER)[number]) && list.length > 0) {
        ordered.push({ topic: t, courses: list })
      }
    }
    return ordered
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOfficial, selectedTopic, hideFinished, normalizedQuery, installedById])

  const activeFilterCount = (selectedTopic ? 1 : 0) + (hideFinished ? 1 : 0)

  const handleQueryChange = (next: string) => {
    setLocalQuery(next)
    onSearchChange(next)
  }

  const closeSearch = () => {
    handleQueryChange('')
    setSearchOpen(false)
  }

  const openCourse = (course: SiteCourse) => {
    logInfo('course', 'course.opened', `Opened course "${course.name}" from ${isOthers ? 'Others' : 'Library'}.`, {
      courseId: course.id,
      courseName: course.name,
      source: isOthers ? 'others' : 'library',
    })
    onNavigate(`/course/${encodeURIComponent(course.id)}`)
  }

  const addCourse = (course: SiteCourse) => {
    if (installOfficialCourseById(course.id)) {
      setInstallRev(r => r + 1)
      onNotice?.(`Added ${course.name}`)
    }
  }

  return (
    <div className="sx-v3-lib" data-testid="page-library" data-place={isOthers ? 'others' : 'library'}>
      <header className="sx-v3-lib-bar">
        <h1 className="sx-v3-lib-title">{isOthers ? 'Others' : 'Library'}</h1>

        <div className="sx-v3-lib-center">
          <CapsuleControl
            choices={LIBRARY_TABS}
            value={view}
            onChange={setView}
            ariaLabel="Course List"
            testId="library-tab-switch"
          />
        </div>

        <div className="sx-v3-lib-tools">
          {/* One quiet Filter 3D button */}
          <div className="sx-v3-lib-filter-wrap">
            <button
              ref={filterBtnRef}
              type="button"
              className="sx-key-choice sx-v3-lib-filter-btn"
              data-size="compact"
              aria-expanded={filterOpen}
              aria-pressed={activeFilterCount > 0}
              data-testid="library-filter-btn"
              onClick={() => setFilterOpen(o => !o)}
            >
              <SlidersHorizontal size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Filter</span>
            </button>

            {filterOpen && (
              <MenuPanel
                open={filterOpen}
                onClose={() => setFilterOpen(false)}
                anchorRef={filterBtnRef}
                ariaLabel="Filter Courses"
                testId="library-filter-menu"
              >
                <div className="sx-v3-filter-section">
                  <span className="sx-v3-filter-heading">Topic</span>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={selectedTopic === null}
                    className="sx-menu-row"
                    data-testid="filter-topic-all"
                    onClick={() => setSelectedTopic(null)}
                  >
                    <span>All Topics</span>
                    {selectedTopic === null && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                  </button>
                  {availableTopics.map(topic => (
                    <button
                      key={topic}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selectedTopic === topic}
                      className="sx-menu-row"
                      data-testid={`filter-topic-${topic.toLowerCase()}`}
                      onClick={() => setSelectedTopic(topic)}
                    >
                      <span>{topic}</span>
                      {selectedTopic === topic && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                    </button>
                  ))}
                </div>

                <div className="sx-v3-filter-sep" />

                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={hideFinished}
                  className="sx-menu-row"
                  data-testid="filter-hide-finished"
                  onClick={() => setHideFinished(h => !h)}
                >
                  <span>Hide Finished</span>
                  {hideFinished && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                </button>
              </MenuPanel>
            )}
          </div>

          {/* Search icon opening in place into compact "Search Library" field */}
          <div className={`sx-v3-lib-search${searchOpen ? ' is-open' : ''}`} data-testid="library-search-box">
            {searchOpen ? (
              <div className="sx-v3-lib-search-field">
                <Search size={15} strokeWidth={2.2} className="sx-v3-lib-search-ico" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  className="sx-v3-lib-search-input"
                  placeholder="Search Library"
                  aria-label="Search Library"
                  data-testid="library-search-input"
                  value={localQuery}
                  onChange={e => handleQueryChange(e.target.value)}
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
                aria-label="Search Library"
                title="Search Library"
                data-testid="library-search-toggle"
                onClick={() => setSearchOpen(true)}
              >
                <span>
                  <Search size={17} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <Slot
        id="library.before-grid@1"
        model={{
          count: view === 'installed' ? filteredInstalled.length : shelvesByTopic.reduce((n, s) => n + s.courses.length, 0),
          total: view === 'installed' ? installedCourses.length : allOfficial.length,
          activeState: 'all',
          activeSubject: selectedTopic,
          searchValue: localQuery,
        }}
        className="sx-v3-lib-slot"
      />

      {view === 'installed' ? (
        installedCourses.length === 0 ? (
          <div className="sx-v3-lib-empty" data-testid="library-empty">
            <h2>No Courses Yet</h2>
            <p>Every course you add is kept here.</p>
            <Key size="small" width="words" data-testid="library-browse-all" onClick={() => setView('all')}>
              Browse All Courses
            </Key>
          </div>
        ) : filteredInstalled.length === 0 ? (
          <div className="sx-v3-lib-empty" data-testid="library-nothing-found">
            <h2>Nothing Matches</h2>
            <p>Try a different search or clear your filter.</p>
            <Key
              size="small"
              width="words"
              tone="quiet"
              onClick={() => {
                handleQueryChange('')
                setSelectedTopic(null)
                setHideFinished(false)
              }}
            >
              Clear Filter
            </Key>
          </div>
        ) : (
          <section className="sx-v3-lib-grid" aria-label="Installed Courses" data-testid="library-installed-list">
            {filteredInstalled.map(course => {
              const done = finishedLessonCount(course)
              const total = course.lessons.length
              const finished = total > 0 && done >= total
              return (
                <button
                  key={course.id}
                  type="button"
                  className={`sx-key-choice sx-v3-lib-course-btn${finished ? ' is-finished' : ''}`}
                  data-testid="library-course-card"
                  data-course-id={course.id}
                  onClick={() => openCourse(course)}
                >
                  <span className="sx-v3-lib-thumb" aria-hidden="true">
                    <PixelSceneCanvas
                      scene={sceneIdForCourse(course.id)}
                      hue={course.cover.hue as SyntaxHue}
                      dark={dark}
                      staticOnly={true}
                      className="sx-v3-lib-canvas"
                    />
                  </span>
                  <span className="sx-v3-lib-copy">
                    <span className="sx-v3-lib-name">{course.name}</span>
                    <span className="sx-v3-lib-meta">
                      {finished ? 'Finished' : done > 0 ? `${done} of ${total} Lessons` : `${total} Lessons`}
                    </span>
                  </span>
                  <Slot id="library.card.badge@1" model={{ course: badgeCourse(course) }} className="sx-v3-lib-badge-slot" />
                  {finished && (
                    <span className="sx-v3-lib-done" aria-label="Finished">
                      <Check size={14} strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </button>
              )
            })}
          </section>
        )
      ) : shelvesByTopic.length === 0 ? (
        <div className="sx-v3-lib-empty" data-testid="library-nothing-found">
          <h2>Nothing Matches</h2>
          <p>Try a different search or clear your filter.</p>
          <Key
            size="small"
            width="words"
            tone="quiet"
            onClick={() => {
              handleQueryChange('')
              setSelectedTopic(null)
              setHideFinished(false)
            }}
          >
            Clear Filter
          </Key>
        </div>
      ) : (
        <div className="sx-v3-lib-shelves" data-testid="library-all-shelves">
          {shelvesByTopic.map(({ topic, courses }) => (
            <section key={topic} className="sx-v3-lib-shelf" data-testid={`library-shelf-${topic.toLowerCase()}`}>
              <h2 className="sx-v3-lib-shelf-title">{topic}</h2>
              <div className="sx-v3-lib-grid">
                {courses.map(course => {
                  const isOwned = installedIds.has(course.id)
                  const live = installedById.get(course.id) ?? course
                  const done = finishedLessonCount(live)
                  const total = live.lessons.length
                  const finished = isOwned && total > 0 && done >= total
                  return (
                    <div
                      key={course.id}
                      className={`sx-v3-lib-shelf-item${finished ? ' is-finished' : ''}`}
                      data-course-id={course.id}
                    >
                      <button
                        type="button"
                        className="sx-key-choice sx-v3-lib-course-btn"
                        data-testid={`library-all-course-${course.id}`}
                        onClick={() => openCourse(live)}
                      >
                        <span className="sx-v3-lib-thumb" aria-hidden="true">
                          <PixelSceneCanvas
                            scene={sceneIdForCourse(course.id)}
                            hue={course.cover.hue as SyntaxHue}
                            dark={dark}
                            staticOnly={true}
                            className="sx-v3-lib-canvas"
                          />
                        </span>
                        <span className="sx-v3-lib-copy">
                          <span className="sx-v3-lib-name">{course.name}</span>
                          <span className="sx-v3-lib-meta">
                            {finished
                              ? 'Finished'
                              : isOwned
                                ? 'Installed'
                                : `${total} Lessons`}
                          </span>
                        </span>
                      </button>

                      {!isOwned && (
                        <button
                          type="button"
                          className="sx-key-choice sx-v3-lib-add-btn"
                          data-size="compact"
                          aria-label={`Add ${course.name}`}
                          data-testid={`library-add-${course.id}`}
                          onClick={e => {
                            e.stopPropagation()
                            addCourse(course)
                          }}
                        >
                          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
