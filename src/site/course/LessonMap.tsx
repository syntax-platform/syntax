import { PlainLessons } from './PlainLessons'
import type { LessonsProps } from './lessonParts'

/** The Map layout of a course's lessons (plan/design/in-course.md 3.2). Being built: a plain list stands in. */
export function LessonMap(props: LessonsProps) {
  return <PlainLessons {...props} layout="map" />
}
