import { PlainLessons } from './PlainLessons'
import type { LessonsProps } from './lessonParts'

/** The Board layout of a course's lessons (plan/design/in-course.md 3.2). Being built: a plain list stands in. */
export function LessonBoard(props: LessonsProps) {
  return <PlainLessons {...props} layout="board" />
}
