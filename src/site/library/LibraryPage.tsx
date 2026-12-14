import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Award, Check, Globe2, Plus, Search, X } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { logDebug, logInfo } from '../core/log'
import { Key } from '../ui/key'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { Slot } from '../slots/Part'
import { AccoladesSheet } from '../school/AccoladesSheet'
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
  type LibraryCourse,
  type LibraryOrder,
  type LibraryStripState,
} from './libraryModel'
import type { LibraryLoadStatus } from './libraryData'
import { LibraryStrip } from './LibraryStrip'
import { LibraryViewMenu } from './LibraryViewMenu'
import './library.css'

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

type OthersView = 'installed' | 'all'

const OTHERS_TABS: readonly CapsuleChoice<OthersView>[] = [
  { value: 'installed', label: 'Installed' },
  { value: 'all', label: 'All Courses' },
]

/** Subjects in this order first, then any others in the order they appear. */
const SUBJECT_ORDER = ['Math', 'Science', 'Computing', 'Data']
const NO_SUBJECT = 'More Courses'

/**
 * The Library (On My Own) and Others (With My School). Owner, 12-13:
 * - The Library is shelves: your courses in rows by subject, each course a 3D button.
 * - Others keeps the Installed / All Courses switch. All Courses is a way out to the
 *   community site, not a second catalogue.
 * - The filter is the original's: the progress strip and the Subject and Order menu.
 * - The Search Library icon opens in place.
 */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, samplesOverride, onNotice }: LibraryPageProps) {
  const [location, setLocation] = useLocation()
  const searchString = useSearch()
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const { courses: siteCourses } = useSiteCourses({ samples: samplesOverride })
  const isOthers = location.split('?')[0] === '/others'
  const base = isOthers ? '/others' : '/library'

  const [view, setView] = useState<OthersView>('installed')
  const [query, setQuery] = useState(searchValue)
  const [searchOpen, setSearchOpen] = useState(Boolean(searchValue))
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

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

  // The original's filter: a progress strip, and Subject and Order in one menu. Both live in the address.
  const visibleStates = useMemo(() => getVisibleStripStates(libraryCourses), [libraryCourses])
  const subjects = useMemo(() => getAvailableSubjects(libraryCourses), [libraryCourses])
  const activeState: LibraryStripState = parseStripStateFromSearch(searchString, visibleStates)
  const activeSubject = parseSubjectFromSearch(searchString, subjects)

  const shown = useMemo(
    () => filterAndOrderCourses(libraryCourses, { state: activeState, subject: activeSubject, query, order }),
    [libraryCourses, activeState, activeSubject, query, order],
  )

  const shelves = useMemo(() => {
    const bySubject = new Map<string, LibraryCourse[]>()
    for (const course of shown) {
      const key = course.subject?.trim() || NO_SUBJECT
      bySubject.set(key, [...(bySubject.get(key) ?? []), course])
    }
    const rank = (subject: string) => {
      const at = SUBJECT_ORDER.indexOf(subject)
      return at >= 0 ? at : subject === NO_SUBJECT ? 999 : 100
    }
    return [...bySubject.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([subject, list]) => ({ subject, list }))
  }, [shown])

  const selectState = useCallback(
    (next: LibraryStripState) => {
      logDebug('library', 'library.filter_changed', `Changed the filter to ${next}.`, { from: activeState, to: next })
      setLocation(buildLibraryUrl({ state: next, subject: activeSubject, base }))
    },
    [activeState, activeSubject, base, setLocation],
  )
  const selectSubject = useCallback(
    (next: string | null) => {
      logDebug('library', 'library.subject_changed', `Changed the subject to ${next ?? 'all subjects'}.`, { to: next })
      setLocation(buildLibraryUrl({ state: activeState, subject: next, base }))
    },
    [activeState, base, setLocation],
  )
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
    setLocation(buildLibraryUrl({ state: 'all', subject: null, base }))
  }

  const openCourse = (course: LibraryCourse) => {
    logInfo('course', 'course.opened', `Opened course "${course.name}" from ${isOthers ? 'Others' : 'Library'}.`, {
      courseId: course.id,
      courseName: course.name,
      source: isOthers ? 'others' : 'library',
    })
    onNavigate(`/course/${encodeURIComponent(course.id)}`)
  }

  const courseButton = (course: LibraryCourse) => {
    const site = siteById.get(course.id)
    const done = course.completedLessons
    const total = course.totalLessons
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
            hue={course.hue as SyntaxHue}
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
        {site && <Slot id="library.card.badge@1" model={{ course: badgeCourse(site) }} className="sx-v3-lib-badge-slot" />}
        {finished && (
          <span className="sx-v3-lib-done" aria-label="Finished">
            <Check size={14} strokeWidth={3} aria-hidden="true" />
          </span>
        )}
      </button>
    )
  }

  const showInstalled = !isOthers || view === 'installed'
  const showControls = showInstalled && libraryCourses.length > 0

  return (
    <div className="sx-v3-lib" data-testid="page-library" data-place={isOthers ? 'others' : 'library'}>
      <header className="sx-v3-lib-bar">
        <h1 className="sx-v3-lib-title">{isOthers ? 'Others' : 'Library'}</h1>

        <div className="sx-v3-lib-center">
          {isOthers && (
            <CapsuleControl choices={OTHERS_TABS} value={view} onChange={setView} ariaLabel="Course List" testId="library-tab-switch" />
          )}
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
                    placeholder="Search Library"
                    aria-label="Search Library"
                    data-testid="library-search-input"
                    value={query}
                    onChange={e => changeQuery(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') closeSearch()
                    }}
                  />
                  <button type="button" className="sx-v3-lib-search-close" aria-label="Close Search" data-testid="library-search-close" onClick={closeSearch}>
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
          )}
          {!isOthers && (
            // On your own the Library carries Accolades, as the school bar does with a school (owner, 12-13).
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

      {showControls && (
        <div className="sx-lib-controls-row" data-testid="library-controls-row">
          {visibleStates.length > 1 && <LibraryStrip states={visibleStates} activeState={activeState} onSelect={selectState} />}
          <LibraryViewMenu
            activeOrder={order}
            onSelectOrder={selectOrder}
            subjects={subjects.length > 1 ? subjects : []}
            activeSubject={activeSubject}
            onSelectSubject={selectSubject}
          />
        </div>
      )}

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

      {!showInstalled ? (
        <CommunityWayOut onAddCourse={() => onNavigate('/add')} onNotice={onNotice} />
      ) : libraryCourses.length === 0 ? (
        <div className="sx-v3-lib-empty" data-testid="library-empty">
          <h2>No Courses Yet</h2>
          <p>Every course you add is kept here.</p>
          <Key size="small" width="words" data-testid="library-add-course" onClick={() => onNavigate('/add')}>
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            Add a Course
          </Key>
        </div>
      ) : shown.length === 0 ? (
        <div className="sx-v3-lib-empty" data-testid="library-nothing-found">
          <h2>Nothing Matches</h2>
          <p>Try a different search or show every course.</p>
          <Key size="small" width="words" tone="quiet" data-testid="library-clear-filter" onClick={clearAll}>
            Show Every Course
          </Key>
        </div>
      ) : isOthers ? (
        <section className="sx-v3-lib-grid" aria-label="Installed Courses" data-testid="library-installed-list">
          {shown.map(courseButton)}
        </section>
      ) : (
        <div className="sx-v3-lib-shelves" data-testid="library-shelves">
          {shelves.map(({ subject, list }) => (
            <section key={subject} className="sx-v3-lib-shelf" aria-label={subject} data-testid={`library-shelf-${subject.toLowerCase().replace(/\s+/g, '-')}`}>
              <h2 className="sx-v3-lib-shelf-title">{subject}</h2>
              <div className="sx-v3-lib-grid">{list.map(courseButton)}</div>
            </section>
          ))}
        </div>
      )}

      {!isOthers && <AccoladesSheet open={accoladesOpen} onClose={() => setAccoladesOpen(false)} />}
    </div>
  )
}

/** Where the community site will open (EXPERIENCE.md section 10). Empty until the site has its address. */
export const COMMUNITY_SITE_URL = ''

/** All Courses in Others: one clear way out to the community site, and Syntax's own courses one press away. */
function CommunityWayOut({ onAddCourse, onNotice }: { onAddCourse: () => void; onNotice?: (message: string) => void }) {
  return (
    <section className="sx-v3-lib-way-out" data-testid="library-community">
      <span className="sx-v3-lib-way-out-icon" aria-hidden="true">
        <Globe2 size={30} strokeWidth={1.9} />
      </span>
      <h2>Every Course Is on the Community Site</h2>
      <p>Courses people make and share, by topic, ready to add to Syntax.</p>
      <div className="sx-v3-lib-way-out-keys">
        <Key
          width="words"
          data-testid="library-open-community"
          onClick={() => {
            if (COMMUNITY_SITE_URL) {
              window.open(COMMUNITY_SITE_URL, '_blank', 'noopener')
              return
            }
            logInfo('library', 'library.community_not_ready', 'The community site has no address yet.')
            onNotice?.('The community site opens soon. For now, add one of Syntax\'s own courses.')
          }}
        >
          <Globe2 size={17} strokeWidth={2.2} aria-hidden="true" />
          Open the Community Site
        </Key>
        <Key width="words" tone="quiet" data-testid="library-add-course" onClick={onAddCourse}>
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          Add a Syntax Course
        </Key>
      </div>
    </section>
  )
}
