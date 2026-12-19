import { useMemo } from 'react'
import { getOnboardingStarterCourses } from '../../courses/installCourse'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** On My Own only (AGREED R13): three lessons, Unit Circle first, none chosen for the person. */
export function StartersStep({ draft, choose, next, showSema }: StepProps) {
  const courses = useMemo(() => getOnboardingStarterCourses(), [])
  const toggle = (id: string) =>
    choose({ starterIds: draft.starterIds.includes(id) ? draft.starterIds.filter(x => x !== id) : [...draft.starterIds, id] })
  return (
    <Step
      testId="onboarding-starters"
      title="Pick a Few Lessons"
      showSema={showSema}
      action={{ label: draft.starterIds.length ? 'Continue' : 'Skip for Now', testId: 'onboarding-starters-continue', onPress: () => next() }}
    >
      <Choices label="Starter Lessons" multiple>
        {courses.map(course => (
          <Choice
            key={course.id}
            kind="checkbox"
            name="starters"
            testId={`onboarding-starter-${course.id}`}
            checked={draft.starterIds.includes(course.id)}
            onChange={() => toggle(course.id)}
            label={course.name}
            detail={course.subject ?? 'Math'}
          />
        ))}
      </Choices>
    </Step>
  )
}
