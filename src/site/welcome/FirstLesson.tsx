import { useEffect, useMemo, useRef } from 'react'
import { logInfo } from '../core/log'
import { officialCourses, readInstalledCourseIds } from '../courses'
import { siteCourseToHomeItem, type HomeCourseItem } from '../home/homeData'
import { lessonPath, useOpenLesson } from '../home/useOpenLesson'
import { LessonTile } from '../pixelCards/LessonTile'
import { Key } from '../ui/key'
import { quietFocus } from '../ui/quietFocus'
import { WelcomeLayout } from './WelcomeLayout'
import { markWelcomeDone } from './welcomeDone'
import './firstLesson.css'

/** Four that start with something to touch, from different corners of Syntax. */
const FIRST = ['sample-patterns-in-sound', 'sample-orbits-and-gravity', 'sample-counting-arrangements', 'sample-boolean-circuits']

/** What a new account sees: a few lessons, each one press from being done. */
export function FirstLesson({ onNavigate }: { onNavigate: (path: string, options?: { replace?: boolean }) => void }) {
  const lessons = useMemo(() => {
    const here = readInstalledCourseIds()
    const official = new Map(officialCourses().map(course => [course.id, course]))
    return FIRST.flatMap(id => official.get(id) ?? []).map(course => siteCourseToHomeItem(course, here.has(course.id)))
  }, [])
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => quietFocus(title.current), [])

  const openLesson = useOpenLesson(onNavigate)
  const leave = (course?: HomeCourseItem) => {
    markWelcomeDone()
    logInfo('welcome', 'welcome.left', 'Finished the welcome.', { courseId: course?.id ?? null })
    // Home takes the welcome's place, so Back from the lesson leads there and not to being welcomed again.
    onNavigate('/', { replace: true })
    if (course) openLesson(course)
  }

  return (
    <WelcomeLayout signedIn>
      <div className="sx-first" data-testid="first-lesson">
        <h1 ref={title} className="sx-wel-title" tabIndex={-1}>Pick Your First Lesson</h1>
        <ul className="sx-first-lessons" role="list">
          {lessons.map(course => (
            <li key={course.id}>
              <LessonTile
                lesson={{ ...course, name: course.nextLessonTitle }}
                line={course.name}
                href={lessonPath(course)}
                testId={`first-lesson-${course.id}`}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  leave(course)
                }}
              />
            </li>
          ))}
        </ul>
        <Key tone="quiet" width="full" data-testid="first-lesson-skip" onClick={() => leave()}>
          Look Around First
        </Key>
      </div>
    </WelcomeLayout>
  )
}
