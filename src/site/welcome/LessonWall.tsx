import { useMemo } from 'react'
import { CourseCover } from '../components/CourseCover'
import { readCommunityLessons } from '../community/community'
import './lessonWall.css'

/** How many covers the wall shows: two rows of three. */
const WALL = 6

/**
 * A wall of Syntax's own lessons, so what a lesson is can be seen before a word is read. Sign-in
 * and the onboarding welcome both show it (mockup choice, 2026-12-19). Only pictures: it is hidden
 * from screen readers, which hear the words beside it.
 */
export function LessonWall({ className }: { className?: string }) {
  const wall = useMemo(() => readCommunityLessons().slice(0, WALL), [])
  return (
    <ul className={className ? `sx-lesson-wall ${className}` : 'sx-lesson-wall'} aria-hidden="true" data-testid="lesson-wall">
      {wall.map(({ course }) => (
        <li key={course.id}>
          <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
        </li>
      ))}
    </ul>
  )
}
