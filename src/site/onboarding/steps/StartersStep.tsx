import { useMemo } from 'react'
import { CourseCover } from '../../components/CourseCover'
import { getOnboardingStarterCourses } from '../../courses/installCourse'
import { readCommunityCourses } from '../../community/community'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** On My Own only (AGREED R13): three lessons, Unit Circle first, none chosen for the person. */
export function StartersStep({ draft, choose, next, showSema }: StepProps) {
  const courses = useMemo(() => getOnboardingStarterCourses(), [])
  const covers = useMemo(() => new Map(readCommunityCourses().map(({ course }) => [course.id, course])), [])
  const toggle = (id: string) =>
    choose({ starterIds: draft.starterIds.includes(id) ? draft.starterIds.filter(x => x !== id) : [...draft.starterIds, id] })
  return (
    <Step
      testId="onboarding-starters"
      title="Pick a Few Lessons"
      showSema={showSema}
      action={{ label: draft.starterIds.length ? 'Start Learning' : 'Skip for Now', testId: 'onboarding-starters-continue', onPress: () => next() }}
    >
      <Choices label="Starter Lessons" multiple>
        {courses.map(course => {
          const cover = covers.get(course.id)
          return (
            <Choice
              key={course.id}
              kind="checkbox"
              name="starters"
              testId={`onboarding-starter-${course.id}`}
              checked={draft.starterIds.includes(course.id)}
              onChange={() => toggle(course.id)}
              media={cover && <CourseCover course={cover} showBadgeSlot={false} showProgressLine={false} />}
              label={course.name}
              detail={course.subject ?? 'Math'}
            />
          )
        })}
      </Choices>
    </Step>
  )
}
