import { useMemo } from 'react'
import { useSiteCourses } from '../courses'
import { isCourseFinished, siteCourseToHomeItem, type HomeCourseItem } from '../home/homeData'
import { lessonPath, useOpenLesson } from '../home/useOpenLesson'
import { LessonTile } from '../pixelCards/LessonTile'
import './startHere.css'

/** Four that start with something to touch, from different corners of Syntax. */
const FIRST = ['sample-patterns-in-sound', 'sample-orbits-and-gravity', 'sample-counting-arrangements', 'sample-boolean-circuits']

/** Four lessons to begin with, each named by its question and one press from being done. What was added already comes first. */
export function StartHere({ onNavigate, onOpen }: {
  onNavigate: (path: string) => void
  /** Before the pressed lesson opens. */
  onOpen?: (course: HomeCourseItem) => void
}) {
  const { courses, available } = useSiteCourses()
  const lessons = useMemo(() => {
    const mine = courses.filter(course => course.enabled && course.lessons.length > 0).map(course => siteCourseToHomeItem(course, true))
    const others = FIRST.flatMap(id => available.find(course => course.id === id) ?? [])
      .filter(course => !courses.some(here => here.id === course.id))
      .map(course => siteCourseToHomeItem(course, false))
    return [...mine.filter(course => !isCourseFinished(course)), ...others].slice(0, 4)
  }, [courses, available])
  const openLesson = useOpenLesson(onNavigate)

  return (
    <div className="sx-start-here-room">
      <ul className="sx-start-here" role="list">
        {lessons.map(course => (
          <li key={course.id}>
            <LessonTile
              lesson={{ ...course, name: course.nextLessonTitle }}
              line={course.name}
              href={lessonPath(course)}
              testId={`start-${course.id}`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onOpen?.(course)
                openLesson(course)
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
