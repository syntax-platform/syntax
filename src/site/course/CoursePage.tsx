import { useEffect, useMemo } from 'react'
import { logInfo, logWarn } from '../core/log'
import { isOfficial, recordCourseProgressOpened, tellPagesLater, tellPagesNow, type SiteCourse } from '../courses'
import { addCourseToLibrary } from '../courses/installCourse'
import { levelTag, subjectTag, SYNTAX_TAG, tagsOf } from '../courseRow/CourseTags'
import { lessonToFinishFirst, readCourse } from './courseReading'
import { OpenCourse } from './OpenCourse'
import './coursePage.css'

export interface CoursePageProps {
  course: SiteCourse
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/** A course that is not in the Library yet, by its address. Starting it adds it; one that is there opens in the Library. */
export function CoursePage({ course, onNavigate, onNotice }: CoursePageProps) {
  const reading = useMemo(() => readCourse(course, { owned: false }), [course])
  useEffect(() => {
    if (reading.standing === 'no-lessons') logWarn('course', 'course.no_lessons', `${course.name} has no lessons yet.`, { courseId: course.id })
  }, [reading.standing, course.id, course.name])
  const start = (lessonId: string) => {
    const first = lessonToFinishFirst(course, lessonId)
    if (first) return onNotice?.(`Finish Lesson ${first.number} and this one opens`)
    tellPagesLater()
    const added = addCourseToLibrary(course)
    if (!added.ok) {
      tellPagesNow()
      logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, { id: course.id, error: added.error, source: 'course-page' })
      return onNotice?.(`${course.name} didn't add. Try again`)
    }
    logInfo('add', 'add.item_added', `Added ${course.name}.`, { id: course.id, kind: 'course', source: 'course-page' })
    recordCourseProgressOpened(course.id, lessonId)
    onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(lessonId)}`)
  }
  return (
    <div className="sx-course-page" data-testid="page-course">
      <h1 className="sx-sr-only">{course.name}</h1>
      <OpenCourse
        course={course}
        reading={reading}
        line="Not in Your Library"
        tags={tagsOf(subjectTag(course.subject), levelTag(course.level), isOfficial(course) && SYNTAX_TAG)}
        onLesson={start}
      />
    </div>
  )
}
