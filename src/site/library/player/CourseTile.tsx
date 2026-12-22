import { Check } from 'lucide-react'
import { memo } from 'react'
import { courseColorVars } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

/** A course, small: its thing on its colour, with how far along it is at the foot, or a tick once it is finished. */
export const CourseTile = memo(function CourseTile({ lesson: { course } }: { lesson: YourLesson }) {
  const state = getCourseState(course)
  return (
    <span className="sx-course-tile" style={courseColorVars(course.hue)} aria-hidden="true">
      <LessonObject lesson={course} />
      {state === 'in-progress' && (
        <span className="sx-course-tile-line">
          <i style={{ transform: `scaleX(${Math.max(0.08, course.completedLessons / Math.max(1, course.totalLessons))})` }} />
        </span>
      )}
      {state === 'finished' && (
        <b>
          <Check strokeWidth={4} />
        </b>
      )}
    </span>
  )
})
