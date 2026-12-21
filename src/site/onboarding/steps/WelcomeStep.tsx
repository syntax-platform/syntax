import { LessonWall } from '../../welcome/LessonWall'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/**
 * The first screen after sign-up: Sema says hello beside a wall of Syntax's own lessons
 * (mockup choice, 2026-12-19). One key goes on, to choosing the first lessons.
 */
export function WelcomeStep({ next, showSema }: StepProps) {
  return (
    <Step
      testId="onboarding-welcome"
      title="Welcome to Syntax"
      showSema={showSema}
      wide
      action={{ label: 'Pick Your First Lessons', testId: 'onboarding-welcome-continue', onPress: () => next() }}
    >
      <p className="sx-onb-lead">Lessons you do, not lessons you read. You see an idea, touch it, get it wrong, and find out exactly why.</p>
      <LessonWall className="sx-onb-wall" />
    </Step>
  )
}
