import { useMemo, useState, type CSSProperties } from 'react'
import { Eye, EyeOff, Plus } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { CourseTile } from '../ui/card'
import { Key } from '../ui/key'
import type { CourseArtKind, CourseCoverHue } from './libraryModel'
import type { ClassDoc, CourseCard, School } from './shelf/model'
import { schoolLibrary, type Facts } from './shelf/rules'
import { sampleCourseId } from './shelf/sample'
import { SchoolCrest } from './shelf/schoolCatalog'
import type { ShelfCourse } from './shelfData'

export type SchoolSortOrder = 'by-class' | 'newest' | 'name'

export interface SchoolLibraryViewProps {
  school: School
  facts: Facts
  courses: ReadonlyMap<string, ShelfCourse>
  classes: ReadonlyMap<string, ClassDoc>
  cardOf: (ref: string) => CourseCard | undefined
  searchQuery: string
  hideFinished: boolean
  onToggleHideFinished: () => void
  onOpenCourse: (courseId: string, fallbackCard?: CourseCard) => void
  onAddClassesForSchool: (schoolId: string) => void
}

const VALID_ARTS = new Set<string>([
  'slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree',
  'orbit', 'angle', 'arc', 'sort', 'pen', 'formula', 'letter',
])

function safeArt(picture: string): CourseArtKind {
  return (VALID_ARTS.has(picture) ? picture : 'letter') as CourseArtKind
}

/**
 * Full library for one school (Example Academy, Example Tutoring, etc.).
 * Every school course is shown in full rich colour on a raised 3D CourseTile,
 * never locked, grey, or dimmed.
 */
export function SchoolLibraryView({
  school,
  facts,
  courses,
  classes,
  cardOf,
  searchQuery,
  hideFinished,
  onToggleHideFinished,
  onOpenCourse,
  onAddClassesForSchool,
}: SchoolLibraryViewProps) {
  const [selectedGrade, setSelectedGrade] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<SchoolSortOrder>('by-class')

  const schoolItems = useMemo(() => {
    const raw = schoolLibrary(
      school,
      facts,
      cardOf,
      selectedGrade === 'all' ? undefined : selectedGrade,
    )
    const q = searchQuery.trim().toLowerCase()
    const filtered = raw.filter(item => {
      const id = sampleCourseId(item.card.ref)
      const known = courses.get(id)
      const isFinished = Boolean(known && known.lessons > 0 && known.finished >= known.lessons)
      if (hideFinished && isFinished) return false
      if (!q) return true
      const classNames = item.classes
        .map(cid => classes.get(cid)?.name ?? '')
        .join(' ')
        .toLowerCase()
      return (
        item.card.name.toLowerCase().includes(q) ||
        (item.card.subject?.toLowerCase().includes(q) ?? false) ||
        classNames.includes(q)
      )
    })

    if (sortOrder === 'name') {
      return [...filtered].sort((a, b) => a.card.name.localeCompare(b.card.name))
    }
    if (sortOrder === 'newest') {
      return [...filtered].sort((a, b) => b.card.updated.localeCompare(a.card.updated))
    }
    return filtered
  }, [school, facts, cardOf, selectedGrade, searchQuery, courses, hideFinished, classes, sortOrder])

  const finishedCount = useMemo(() => {
    const raw = schoolLibrary(
      school,
      facts,
      cardOf,
      selectedGrade === 'all' ? undefined : selectedGrade,
    )
    let count = 0
    for (const item of raw) {
      const known = courses.get(sampleCourseId(item.card.ref))
      if (known && known.lessons > 0 && known.finished >= known.lessons) count += 1
    }
    return count
  }, [school, facts, cardOf, selectedGrade, courses])

  const pair = COURSE_HUE_LINE_COLORS[school.colour]

  return (
    <div
      className="sx-school-view"
      data-testid={`school-library-${school.id}`}
      style={
        {
          '--school-l': pair.light,
          '--school-d': pair.dark,
        } as CSSProperties
      }
    >
      <div className="sx-school-banner">
        <div className="sx-school-banner-id">
          <span className="sx-school-banner-crest" aria-hidden="true">
            <SchoolCrest mark={school.mark} size={24} />
          </span>
          <div className="sx-school-banner-text">
            <h2 className="sx-school-banner-title">{school.name}</h2>
            <p className="sx-school-banner-sub">
              Every course from {school.name} is open to explore and start anytime.
            </p>
          </div>
        </div>
        <Key
          size="small"
          width="words"
          tone="quiet"
          data-testid="school-manage-classes"
          onClick={() => onAddClassesForSchool(school.id)}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>Choose Classes</span>
        </Key>
      </div>

      <div className="sx-lib-controls-3d">
        <div className="sx-lib-filter-pills" role="group" aria-label="Filter by Grade">
          <button
            type="button"
            className={`sx-lib-3d-tab is-compact${selectedGrade === 'all' ? ' is-active' : ''}`}
            aria-pressed={selectedGrade === 'all'}
            data-testid="school-grade-all"
            onClick={() => setSelectedGrade('all')}
          >
            <span className="sx-lib-3d-tab-face">All Grades</span>
          </button>
          {school.grades.map(grade => (
            <button
              key={grade}
              type="button"
              className={`sx-lib-3d-tab is-compact${selectedGrade === grade ? ' is-active' : ''}`}
              aria-pressed={selectedGrade === grade}
              data-testid={`school-grade-${grade}`}
              onClick={() => setSelectedGrade(grade)}
            >
              <span className="sx-lib-3d-tab-face">Grade {grade}</span>
            </button>
          ))}
        </div>

        <div className="sx-lib-right-controls">
          {finishedCount > 0 && (
            <button
              type="button"
              className={`sx-lib-3d-tab is-compact${hideFinished ? ' is-active' : ''}`}
              aria-pressed={hideFinished}
              data-testid="school-hide-finished"
              onClick={onToggleHideFinished}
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

          <div className="sx-lib-sort-group" role="group" aria-label="Sort School Courses">
            {(
              [
                ['by-class', 'By Class'],
                ['newest', 'Newest'],
                ['name', 'Name'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`sx-lib-3d-tab is-compact${sortOrder === id ? ' is-active' : ''}`}
                aria-pressed={sortOrder === id}
                data-testid={`school-sort-${id}`}
                onClick={() => setSortOrder(id)}
              >
                <span className="sx-lib-3d-tab-face">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {schoolItems.length === 0 ? (
        <div className="sx-lib-empty-panel" data-testid="school-empty-filtered">
          <h3>No Courses Match This Filter</h3>
          <p>Try another grade, show finished courses, or clear your search.</p>
          <div className="sx-lib-empty-actions">
            {selectedGrade !== 'all' && (
              <Key size="small" width="words" tone="quiet" onClick={() => setSelectedGrade('all')}>
                All Grades
              </Key>
            )}
            {hideFinished && (
              <Key size="small" width="words" tone="quiet" onClick={onToggleHideFinished}>
                Show Finished
              </Key>
            )}
          </div>
        </div>
      ) : (
        <ul
          className="sx-lib-tile-grid"
          role="list"
          aria-label={`${school.name} Courses`}
          data-testid="school-courses-grid"
        >
          {schoolItems.map(item => {
            const id = sampleCourseId(item.card.ref)
            const known = courses.get(id)
            const classLabel = item.classes
              .map(cid => classes.get(cid)?.name)
              .filter(Boolean)
              .slice(0, 2)
              .join(' · ')
            const finished = known?.finished ?? 0
            const total = known?.lessons ?? item.card.lessons
            const line =
              total > 0 && finished >= total
                ? 'Finished'
                : finished > 0
                  ? `${finished} of ${total} Lessons`
                  : classLabel || `${total} ${total === 1 ? 'Lesson' : 'Lessons'}`

            return (
              <li key={item.card.ref} className="sx-lib-tile-item">
                <CourseTile
                  course={{
                    id,
                    name: item.card.name,
                    hue: item.card.colour as CourseCoverHue,
                    art: safeArt(item.card.picture),
                    completedLessons: finished,
                    totalLessons: total,
                    hasOpenedLesson: Boolean(known?.opened),
                  }}
                  href={`#/course/${encodeURIComponent(id)}`}
                  line={line}
                  ariaLabel={`${item.card.name}. ${line}.`}
                  testId={`school-course-tile-${id}`}
                  onOpen={() => onOpenCourse(id, item.card)}
                />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
