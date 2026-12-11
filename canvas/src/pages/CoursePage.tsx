import { navigate } from '../lib/navigate'
import { useT } from '../lib/i18n'
import { Pressable } from '../components/ui/pressable'
import { LessonMotion } from '../course/lesson/LessonMotion'
import { getCourse, lessonPath } from '../course/courses'
import '../course/action.css'
import '../course/island.css'
import '../course/courseRemake.css'

/** The course page and the lesson page from Syntax. A lesson is one page: Close, the bar, the name, the graph. */
export function CoursePage({ courseId, lessonId }: { courseId: string; lessonId: string | null }) {
  const t = useT()
  const course = getCourse(courseId)

  if (!course || course.lessons.length === 0) {
    return (
      <section className="syntax-lesson">
        <p className="syntax-lesson-missing">{t('home.courseMissing')}</p>
      </section>
    )
  }

  const lesson = lessonId ? course.lessons.find((item) => item.id === lessonId) : undefined
  if (lesson) {
    const index = course.lessons.findIndex((item) => item.id === lesson.id) + 1
    return (
      <section className="syntax-lesson sx-remake-page sx-remake-fullscreen" data-testid="page-lesson-remake">
        <div className="sx-remake-back-row">
          <Pressable
            layout="inline"
            focus="none"
            className="sx-remake-close"
            aria-label={t('home.courseClose')}
            title={t('home.courseClose')}
            data-testid="remake-back-course"
            onClick={() => navigate(`/course/${course.id}`)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Pressable>
          <div
            className="sx-remake-page-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={course.lessons.length}
            aria-valuenow={index}
            aria-valuetext={t('home.lessonPage', { page: index, count: course.lessons.length })}
            data-testid="lesson-page-bar"
            data-done="false"
          >
            <span className="sx-remake-page-bar-fill" />
          </div>
        </div>
        <div className="sx-remake-lesson-stage">
          <h1 className="sx-remake-lesson-name-line">{lesson.name}</h1>
          <LessonMotion lessonId={lesson.kind} />
        </div>
      </section>
    )
  }

  const lead = course.lessons[0]!
  const place = t('home.lessonPlace', { course: course.name, lesson: 1, count: course.lessons.length })
  return (
    <section className="syntax-lesson sx-remake-page" data-testid="page-course-remake">
      <div className="sx-island is-flush is-interactive">
        <a
          href={lessonPath(course, lead.id)}
          className="sx-remake-stage sx-remake-lead"
          aria-label={`${t('home.courseOpen')}, ${lead.name}. ${place}`}
          data-testid="course-primary-action"
          onClick={(event) => {
            event.preventDefault()
            navigate(lessonPath(course, lead.id))
          }}
        >
          <div className="sx-remake-copy">
            <h1 className="sx-remake-title">{lead.name}</h1>
            <p className="sx-remake-notice" data-testid="course-progress-line">
              {place}
            </p>
            <span className="sx-action-btn is-primary sx-remake-lead-word" aria-hidden="true">
              {t('home.courseOpen')}
            </span>
          </div>
        </a>
      </div>
      <div className="sx-remake-lessons">
        <h2 className="sx-remake-lessons-heading">{t('home.courseLessons')}</h2>
        <ol className="sx-remake-lessons-list" data-testid="course-lesson-list">
          {course.lessons.map((item, index) => (
            <li key={item.id}>
              <a
                href={lessonPath(course, item.id)}
                className="sx-remake-lesson-link"
                data-testid={`course-lesson-${item.id}`}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(lessonPath(course, item.id))
                }}
              >
                <span className="sx-remake-lesson-name">{item.name}</span>
                <span className="sx-remake-lesson-page">
                  {t('home.lessonPage', { page: index + 1, count: course.lessons.length })}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
