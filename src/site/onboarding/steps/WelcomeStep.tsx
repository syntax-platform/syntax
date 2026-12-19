import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** The first screen after sign-up: Sema says hello, one line says what Syntax is, one key goes on. */
export function WelcomeStep({ next, showSema }: StepProps) {
  return (
    <Step
      testId="onboarding-welcome"
      title="Welcome to Syntax"
      showSema={showSema}
      action={{ label: 'Get Started', testId: 'onboarding-welcome-continue', onPress: () => next() }}
    >
      <p className="sx-onb-lead">Lessons you do, not lessons you read. Pick a few to start, and they wait for you on Home.</p>
    </Step>
  )
}
