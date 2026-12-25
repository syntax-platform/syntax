import { LessonTile } from '../pixelCards/LessonTile'
import { usePhone } from '../ui/useMedia'
import { useWidth } from '../ui/useWidth'
import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'
import { lessonPath } from './useOpenLesson'

const LEAST = 172
const GAP = 20
/** As many as a phone lets you swipe through; See All has the rest. */
const SWIPED = 8

function where(course: HomeCourseItem): string {
  if (isCourseFinished(course)) return 'Finished'
  if (isCourseInProgress(course)) return `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`
  return `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`
}

/** Your other courses as covers, one row of them, which a phone swipes through. One press starts the next lesson. */
export function HomeCourses({ courses, mine, onOpen, onNavigate }: {
  courses: readonly HomeCourseItem[]
  /** False for a new account, which is shown courses to start with instead. */
  mine: boolean
  onOpen: (course: HomeCourseItem) => void
  onNavigate: (path: string) => void
}) {
  const [row, width] = useWidth<HTMLUListElement>()
  const columns = width ? Math.max(2, Math.min(8, Math.floor((width + GAP) / (LEAST + GAP)))) : 4
  const swipes = usePhone()
  const room = columns === 2 ? 4 : columns
  const shown = courses.slice(0, swipes ? SWIPED : room)
  const browse = shown.length < (swipes ? 3 : room)
  const more = mine ? '/library' : '/community'
  return (
    <section className="sx-home-courses" aria-labelledby="home-courses-title" data-testid="home-courses">
      <header className="sx-home-head">
        <h2 id="home-courses-title">{mine ? 'Your Courses' : 'Courses to Try'}</h2>
        <button type="button" data-testid="home-see-all" onClick={() => onNavigate(more)}><span data-line="words">See All</span></button>
      </header>
      <ul ref={row} role="list" data-swipes={swipes || undefined} style={swipes ? undefined : { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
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
            <button type="button" className="sx-home-browse" data-testid="home-add-course" onClick={() => onNavigate('/community')}>
              <span data-line="words">Browse All</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}
