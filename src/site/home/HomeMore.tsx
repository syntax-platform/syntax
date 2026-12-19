import { Pencil, Plus } from 'lucide-react'
import { CourseCard } from '../ui/card'
import { Island } from '../ui/island'
import { Key } from '../ui/key'
import { isCourseInProgress, type HomeCourseItem } from './homeData'

/** How many covers the row holds on a desk. Fewer lessons leave room for Add a Course at the end. */
const ROW = 5

function where(course: HomeCourseItem): string {
  if (isCourseInProgress(course)) return `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`
  return `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
}

/**
 * The bottom of the Board: your lessons as the Library shows them (owner, 2026-12-19, in place of the Next Up
 * tiles), and Add a Course while there is room. A new account has none yet, so it says where they will be.
 */
export function HomeMore({ courses, onOpen, onNavigate, onEdit }: {
  courses: readonly HomeCourseItem[]
  onOpen: (course: HomeCourseItem) => void
  onNavigate: (path: string) => void
  /** Opens the Board's Edit mode, to move its cards. */
  onEdit: () => void
}) {
  const shown = courses.slice(0, ROW)
  return (
    <Island className="sx-home-more" aria-labelledby="home-more-title" data-testid="home-more">
      <div className="sx-home-more-head">
        <h2 id="home-more-title" className="sx-home-more-title">Your Lessons</h2>
        <div className="sx-home-more-tools">
          <button type="button" className="sx-home-more-all" data-testid="home-edit" onClick={onEdit}>
            <Pencil size={15} strokeWidth={2.2} aria-hidden="true" />
            Edit Home
          </button>
          {courses.length > 0 && (
            <button type="button" className="sx-home-more-all" data-testid="home-more-all" onClick={() => onNavigate('/library')}>
              See All
            </button>
          )}
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="sx-home-more-empty" data-testid="home-more-empty">
          <p>Lessons you add wait here, with your place in each.</p>
          <Key size="small" width="words" data-testid="home-add-course" onClick={() => onNavigate('/settings/community')}>
            <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            Add a Lesson
          </Key>
        </div>
      ) : (
        <ul className="sx-home-more-row" role="list">
          {shown.map(course => (
            <li key={course.id}>
              <CourseCard
                course={course}
                meta={where(course)}
                testId={`home-more-${course.id}`}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onOpen(course)
                }}
              />
            </li>
          ))}
          {shown.length < ROW && (
            <li>
              <button type="button" className="sx-home-more-add" data-testid="home-add-course" onClick={() => onNavigate('/settings/community')}>
                <span className="sx-home-more-add-mark" aria-hidden="true">
                  <Plus size={24} strokeWidth={2.25} />
                </span>
                <span className="sx-home-more-add-name">Add a Lesson</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </Island>
  )
}
