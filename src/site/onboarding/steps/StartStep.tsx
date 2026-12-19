import { useState } from 'react'
import { logInfo } from '../../core/log'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** The first real question: the two ways to use Syntax. Nothing is chosen for the person. */
export function StartStep({ draft, choose, next, showSema }: StepProps) {
  const [asked, setAsked] = useState(false)
  const pick = (path: 'school' | 'solo') => {
    setAsked(false)
    // Changing the way of learning clears what the other way had chosen.
    choose(path === draft.path ? {} : { path, schoolId: null, classId: null, grade: null, classIds: [], starterIds: [] })
  }
  return (
    <Step
      testId="onboarding-start"
      title="Welcome to Syntax"
      showSema={showSema}
      action={{
        label: 'Continue',
        testId: 'onboarding-start-continue',
        waiting: !draft.path,
        onPress: () => {
          if (!draft.path) return setAsked(true)
          logInfo('welcome', 'onboarding.path_chosen', 'Chose how to learn.', { path: draft.path })
          next()
        },
      }}
      hint={asked && <p role="status">Choose one to go on.</p>}
    >
      <Choices label="How You Will Learn" look="tiles">
        <Choice
          name="path"
          testId="onboarding-with-school"
          checked={draft.path === 'school'}
          onChange={() => pick('school')}
          label="With My School"
          tag="Recommended"
          detail="Join your classes and see what your teacher sets."
        />
        <Choice
          name="path"
          testId="onboarding-on-my-own"
          checked={draft.path === 'solo'}
          onChange={() => pick('solo')}
          label="On My Own"
          detail="Pick what you want to learn, at your own pace."
        />
      </Choices>
    </Step>
  )
}
