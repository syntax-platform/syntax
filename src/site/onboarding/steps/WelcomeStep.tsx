import { useMemo } from 'react'
import { CourseCover } from '../../components/CourseCover'
import { readCommunityLessons } from '../../library/community'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** How many covers the welcome's wall shows: two rows of three. */
const WALL = 6

/**
 * The first screen after sign-up: Sema says hello beside a wall of Syntax's own lessons, so what
 * a lesson is can be seen before a word is read (mockup choice, 2026-12-19). One key goes on.
 */
export function WelcomeStep({ next, showSema }: StepProps) {
  const wall = useMemo(() => readCommunityLessons().slice(0, WALL), [])
  return (
    <Step
      testId="onboarding-welcome"
      title="Welcome to Syntax"
      showSema={showSema}
      wide
      action={{ label: 'Pick Your First Lessons', testId: 'onboarding-welcome-continue', onPress: () => next() }}
    >
      <p className="sx-onb-lead">Lessons you do, not lessons you read. You see an idea, touch it, get it wrong, and find out exactly why.</p>
      <ul className="sx-onb-wall" aria-hidden="true">
        {wall.map(({ course }) => (
          <li key={course.id}>
            <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
          </li>
        ))}
      </ul>
    </Step>
  )
}
