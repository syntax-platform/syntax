import { LessonTile } from '../pixelCards/LessonTile'
import { useWidth } from '../ui/useWidth'
import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'
import { lessonPath } from './useOpenLesson'

const LEAST = 172
const GAP = 20

function where(course: HomeCourseItem): string {
  if (isCourseFinished(course)) return 'Finished'
  if (isCourseInProgress(course)) return `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`
  return `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
}

/** Your other courses as covers, one row of them, or two short rows on a phone. One press starts the next lesson. */
export function HomeCourses({ courses, mine, onOpen, onNavigate }: {
  courses: readonly HomeCourseItem[]
  /** False for a new account, which is shown courses to start with instead. */
  mine: boolean
  onOpen: (course: HomeCourseItem) => void
  onNavigate: (path: string) => void
}) {
  const [row, width] = useWidth<HTMLUListElement>()
  const columns = width ? Math.max(2, Math.min(8, Math.floor((width + GAP) / (LEAST + GAP)))) : 4
  const room = columns === 2 ? 4 : columns
  const shown = courses.slice(0, room)
  const browse = shown.length < room
  const more = mine ? '/library' : '/add'
  return (
    <section className="sx-home-courses" aria-labelledby="home-courses-title" data-testid="home-courses">
      <header className="sx-home-head">
        <h2 id="home-courses-title">{mine ? 'Your Courses' : 'Courses to Try'}</h2>
        <button type="button" data-testid="home-see-all" onClick={() => onNavigate(more)}><span data-line="words">{mine ? 'See All' : 'Add a Course'}</span></button>
      </header>
      <ul ref={row} role="list" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {shown.map(course => (
          <li key={course.id}>
            <LessonTile
              lesson={course}
              href={lessonPath(course)}
              line={where(course)}
              progress
              official={course.official}
              testId={`home-course-${course.id}`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onOpen(course)
              }}
            />
          </li>
        ))}
        {browse && (
          <li>
            <button type="button" className="sx-home-browse" data-testid="home-add-course" onClick={() => onNavigate('/add')}>
              <span data-line="words">Add a Course</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}
