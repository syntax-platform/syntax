import { schoolIsOn } from '../../core/schoolSwitch'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

const TITLES = { friend: 'This Invite Link Expired', class: 'This Class Link Has Ended', school: 'This School Link Expired' } as const

/** A link that no longer works: say so, and offer the nearest way on. */
export function ExpiredStep({ arrival, next, finish, showSema }: StepProps) {
  if (arrival.kind !== 'expired') return null
  const browse = () => finish('/library', { path: 'solo', schoolId: null, grade: null, classIds: [] })
  // While School is put away (DECISIONS N87) the only way on is the Library.
  if (!schoolIsOn()) {
    return (
      <Step
        testId="onboarding-expired"
        title={TITLES[arrival.link]}
        showSema={showSema}
        action={{ label: 'Open the Library', testId: 'onboarding-expired-browse', onPress: browse }}
      >
        <p className="sx-onb-lead">Ask for a new link, or find something to learn in the Library.</p>
      </Step>
    )
  }
  const school = arrival.school
  return (
    <Step
      testId="onboarding-expired"
      title={TITLES[arrival.link]}
      showSema={showSema}
      action={
        school
          ? { label: 'Find Your Class', testId: 'onboarding-expired-find-class', onPress: () => next() }
          : { label: 'Find Your School', testId: 'onboarding-expired-join-school', onPress: () => next() }
      }
      hint={
        <button
          type="button"
          className="sx-onb-quiet"
          data-testid="onboarding-expired-browse"
          onClick={browse}
        >
          Learn On My Own
        </button>
      }
    >
      <p className="sx-onb-lead">
        {school ? `Ask your teacher for a new link, or find your class at ${school.name}.` : 'Ask for a new link, or find your school.'}
      </p>
    </Step>
  )
}
