import { getSampleCourses, installSiteExtension, recordCourseProgressOpened } from '../courses'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/welcomeRule'
import { openCanvas } from '../canvas/canvasState'

/**
 * Signed out, with nothing saved: one course to open at its first lesson,
 * and a way to make one. No account talk here.
 */
export function HomeSignedOutStart({ onNavigate }: { onNavigate: (path: string) => void }) {
  const start = () => {
    const sample = getSampleCourses()[0]
    const first = sample?.lessons[0]
    if (!sample || !first) {
      logInfo('home', 'home.try_course_missing', 'No course was ready to try.', {})
      onNavigate('/add')
      return
    }
    installSiteExtension({
      id: sample.id,
      kind: 'course',
      name: sample.name,
      subject: sample.subject,
      author: sample.author,
      quietLine: sample.quietLine,
      cover: sample.cover,
      lessons: sample.lessons.map(lesson => ({ id: lesson.id, name: lesson.name })),
      source: 'sample',
      isSample: true,
    })
    markHasHadCourse()
    recordCourseProgressOpened(sample.id, first.id)
    logInfo('home', 'home.try_course_opened', 'Opened the first lesson of the course to try.', {
      courseId: sample.id,
      lessonId: first.id,
    })
    onNavigate(`/course/${sample.id}/lesson/${first.id}`)
  }

  return (
    <div className="sx-home-state-actions">
      <button
        type="button"
        className="sx-site-btn-primary sx-pressable"
        data-testid="home-try-course"
        onClick={start}
      >
        {getSampleCourses()[0]?.name ?? 'Try a Course'}
      </button>
      <a
        href="#/create"
        className="sx-home-quiet-btn sx-pressable"
        data-testid="home-make-your-own"
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          openCanvas({ kind: 'connect-ai' })
          onNavigate('/create')
        }}
      >
        Or Make Your Own
      </a>
    </div>
  )
}
