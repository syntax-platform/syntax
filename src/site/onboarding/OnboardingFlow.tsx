import { SEMA_ON } from '../semaSwitch'
import { useCallback, useRef, type ReactNode } from 'react'
import { logInfo } from '../core/log'
import { installOnboardingStarters } from '../courses/installCourse'
import { markWelcomeDone } from '../welcome/welcomeDone'
import { OnboardingHeader } from './Frame'
import { STEPS, type Draft, type StepId, type StepProps } from './flow'
import { AllSetStep } from './steps/AllSetStep'
import { StartersStep } from './steps/StartersStep'
import { WelcomeStep } from './steps/WelcomeStep'
import { useFlow } from './useFlow'
import './onboarding.css'

/**
 * Setting up an account, after signing up: a full-screen experience of its own, one question a screen. The screens
 * are in flow.ts, each one a file in steps/.
 */
export function OnboardingFlow({
  initialStep,
  showSema = SEMA_ON,
  onFinished,
}: {
  /** A screen to open on, for States; otherwise the first. */
  initialStep: StepId | null
  showSema?: boolean
  onFinished: (target: string) => void
}) {
  // Keyed by the screen asked for, so opening another screen from States never resumes the last one.
  const { step, draft, goTo, choose, back } = useFlow(`welcome:${initialStep ?? ''}`, () => ({ step: initialStep ?? STEPS[0], draft: { starterIds: [] } }))
  const index = STEPS.indexOf(step)
  const previous = index > 0 ? STEPS[index - 1]! : null

  // Which way the screens move: forward slides in from the right, Back from the left.
  const lastIndex = useRef(index)
  const direction = index < lastIndex.current ? 'back' : 'forward'
  lastIndex.current = index

  const finished = useRef(false)
  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    markWelcomeDone()
    if (draft.starterIds.length) installOnboardingStarters(draft.starterIds)
    logInfo('welcome', 'onboarding.completed', 'Finished setting up the account.', { starters: draft.starterIds.length })
    onFinished('/')
  }, [draft, onFinished])
  const props: StepProps = {
    draft,
    showSema,
    choose: patch => choose({ ...draft, ...patch }),
    next: () => {
      const following = STEPS[index + 1]
      if (following) goTo(following, draft)
      else finish()
    },
    finish,
  }

  return (
    <div className="sx-onb" data-testid="onboarding" data-step={step} data-direction={direction}>
      <OnboardingHeader onBack={previous ? () => back(previous) : null} progress={(index + 1) / STEPS.length} />
      {screenOf(step, props)}
    </div>
  )
}

function screenOf(step: StepId, props: StepProps): ReactNode {
  switch (step) {
    case 'welcome':
      return <WelcomeStep key={step} {...props} />
    case 'starters':
      return <StartersStep key={step} {...props} />
    case 'all-set':
      return <AllSetStep key={step} {...props} />
  }
}

export type { Draft }
