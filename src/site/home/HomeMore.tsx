import { Plus } from 'lucide-react'
import { LessonTile } from '../pixelCards/LessonTile'
import { Island } from '../ui/island'
import { isCourseInProgress, type HomeCourseItem } from './homeData'
import { lessonPath } from './useOpenLesson'

/** How many covers the row holds on a desk. Fewer lessons leave room for Add a Course at the end. */
const ROW = 5

function where(course: HomeCourseItem): string {
  if (isCourseInProgress(course)) return `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`
  return `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
}

/**
 * The bottom of the Board: your lessons as the Library shows them (owner, 2026-12-19, in place of the Next Up
 * tiles), and Add a Course while there is room. A new account has none yet: Add a
 * Lesson comes first, and empty places show where the rest will be.
 */
export function HomeMore({ courses, onOpen, onNavigate }: {
  courses: readonly HomeCourseItem[]
  onOpen: (course: HomeCourseItem) => void
  onNavigate: (path: string) => void
}) {
  const shown = courses.slice(0, ROW)
  return (
    <Island className="sx-home-more" aria-labelledby="home-more-title" data-testid="home-more">
      <div className="sx-home-more-head">
        <div>
          <h2 id="home-more-title" className="sx-home-more-title">Your Courses</h2>
          {shown.length === 0 && <p className="sx-home-more-about" data-testid="home-more-empty">Lessons you add wait here, with your place in each.</p>}
        </div>
        {courses.length > 0 && (
          <button type="button" className="sx-home-more-all" data-testid="home-more-all" onClick={() => onNavigate('/library')}>
            See All
          </button>
        )}
      </div>
      <ul className="sx-home-more-row" role="list" data-empty={shown.length === 0 || undefined}>
        {shown.map(course => (
          <li key={course.id}>
            <LessonTile
              lesson={course}
              href={`#${lessonPath(course)}`}
              line={where(course)}
              progress
              official={course.official}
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
              <span className="sx-home-more-add-name">Add a Course</span>
            </button>
          </li>
        )}
        {shown.length === 0 && Array.from({ length: ROW - 1 }, (_, i) => (
          <li key={i} aria-hidden="true">
            <span className="sx-home-more-waiting" />
          </li>
        ))}
      </ul>
    </Island>
  )
}
