import { CourseCover } from '../components/CourseCover'
import type { HomeCourseItem } from './homeData'

/** Your other lessons (or, for a new account, more to start with): one row of the same covers the Library shows, and the way to all of them. */
export function HomeMore({ title = 'Your Lessons', courses, onOpen, onSeeAll }: {
  title?: string
  courses: readonly HomeCourseItem[]
  onOpen: (course: HomeCourseItem) => void
  onSeeAll: () => void
}) {
  if (courses.length === 0) return null
  return (
    <section className="sx-home-more" aria-labelledby="home-more-title" data-testid="home-more">
      <div className="sx-home-more-head">
        <h2 id="home-more-title" className="sx-home-more-title">{title}</h2>
        <button type="button" className="sx-home-more-all" onClick={onSeeAll}>See All</button>
      </div>
      <div className="sx-home-more-row">
        {courses.slice(0, 4).map(course => (
          <button key={course.id} type="button" className="sx-home-more-item" onClick={() => onOpen(course)}>
            <CourseCover course={course} showProgressLine={course.inLibrary} />
            <span className="sx-home-more-name">{course.name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
