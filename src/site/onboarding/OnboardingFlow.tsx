import { useCallback, useMemo, useRef, type ReactNode } from 'react'
import { logInfo } from '../core/log'
import { installOnboardingStarters } from '../v3/installCourse'
import { completeOnboarding } from '../v3/studentStore'
import { clearFriendAfterLessonPending, parseOnboardingStepParam, type OnboardingEntry, type OnboardingStepParam } from './arrivalLink'
import { CornerLink, OnboardingHeader } from './Frame'
import { firstDraft, previewStart, resolveArrival, stepsOf, type Draft, type StepId, type StepProps } from './flow'
import { AllSetStep } from './steps/AllSetStep'
import { ClassesStep } from './steps/ClassesStep'
import { ExpiredStep } from './steps/ExpiredStep'
import { FindSchoolStep } from './steps/FindSchoolStep'
import { FriendStep } from './steps/FriendStep'
import { GradeStep } from './steps/GradeStep'
import { InvitationStep } from './steps/InvitationStep'
import { ScenesStep } from './steps/ScenesStep'
import { StartersStep } from './steps/StartersStep'
import { StartStep } from './steps/StartStep'
import { useFlow } from './useFlow'
import './onboarding.css'

export { parseOnboardingStepParam, type OnboardingEntry, type OnboardingStepParam }

/**
 * Setting up an account, after signing up: a full-screen experience of its own, one question a
 * screen. Which screens, in which order, is flow.ts; each screen is one file in steps/.
 */
export function OnboardingFlow({
  entry,
  showSema = true,
  onFinished,
}: {
  entry: OnboardingEntry
  showSema?: boolean
  onFinished: (target: string) => void
}) {
  const arrival = useMemo(() => resolveArrival(entry), [entry])
  const preview = entry.kind === 'general' ? previewStart(entry.initialStep ?? null) : null
  const arrivalKey = `${entry.kind}:${JSON.stringify(entry)}`
  const { step, draft, goTo, choose, back } = useFlow(arrivalKey, () => {
    const draft = { ...firstDraft(arrival), ...preview?.draft }
    return { step: preview?.step ?? stepsOf(arrival, draft)[0]!, draft }
  })
  const steps = stepsOf(arrival, draft)
  const index = Math.max(0, steps.indexOf(step))
  const previous = index > 0 ? steps[index - 1]! : null

  // Which way the screens move: forward slides in from the right, Back from the left.
  const lastIndex = useRef(index)
  const direction = index < lastIndex.current ? 'back' : 'forward'
  lastIndex.current = index

  const finished = useRef(false)
  const leave = useCallback(
    (target: string) => {
      if (finished.current) return
      finished.current = true
      onFinished(target)
    },
    [onFinished],
  )
  const finish = useCallback(
    (target: string, patch?: Partial<Draft>) => {
      if (finished.current) return
      const d = { ...draft, ...patch }
      const school = d.path === 'school'
      const classIds = school ? [...new Set([...(d.classId ? [d.classId] : []), ...d.classIds])] : []
      completeOnboarding({ mode: school ? 'school' : 'solo', schoolId: school ? d.schoolId : null, grade: school ? d.grade : null, classIds })
      if (!school && d.starterIds.length) installOnboardingStarters(d.starterIds)
      clearFriendAfterLessonPending()
      logInfo('welcome', 'onboarding.completed', 'Finished setting up the account.', { path: d.path, schoolId: d.schoolId, classCount: classIds.length, target })
      leave(target)
    },
    [draft, leave],
  )
  const next = useCallback(
    (patch?: Partial<Draft>) => {
      const d = { ...draft, ...patch }
      const after = stepsOf(arrival, d)
      const following = after[after.indexOf(step) + 1]
      if (following) goTo(following, d)
      else finish('/', patch)
    },
    [arrival, draft, step, goTo, finish],
  )
  const props: StepProps = {
    arrival,
    draft,
    showSema,
    choose: patch => choose({ ...draft, ...patch }),
    next,
    finish,
    leave,
  }

  const corner = cornerOf(step, props, goTo)
  return (
    <div className="sx-onb" data-testid="v3-onboarding" data-path={arrival.kind === 'general' ? 'general' : arrival.kind} data-step={step} data-direction={direction}>
      <OnboardingHeader onBack={previous ? () => back(previous) : null} progress={(index + 1) / steps.length} corner={corner} />
      {screenOf(step, props)}
    </div>
  )
}

function screenOf(step: StepId, props: StepProps): ReactNode {
  switch (step) {
    case 'scene-1':
    case 'scene-2':
    case 'scene-3':
      // One key for the three beats, so the circle stays on stage between them.
      return <ScenesStep key="scenes" beat={(Number(step.slice(-1)) - 1) as 0 | 1 | 2} {...props} />
    case 'start':
      return <StartStep key={step} {...props} />
    case 'find-school':
      return <FindSchoolStep key={step} {...props} />
    case 'grade':
      return <GradeStep key={step} {...props} />
    case 'classes':
      return <ClassesStep key={step} {...props} />
    case 'starters':
      return <StartersStep key={step} {...props} />
    case 'invitation':
      return <InvitationStep key={step} {...props} />
    case 'friend':
      return <FriendStep key={step} {...props} />
    case 'expired':
      return <ExpiredStep key={step} {...props} />
    case 'all-set':
      return <AllSetStep key={step} {...props} />
  }
}

/** The one quiet word at the top right, where a screen has a second way out. */
function cornerOf(step: StepId, { arrival, draft, leave, finish }: StepProps, goTo: (step: StepId, draft: Draft) => void): ReactNode {
  if (step.startsWith('scene-')) {
    return <CornerLink testId="onboarding-skip" onClick={() => goTo('start', draft)}>Skip</CornerLink>
  }
  if (step === 'invitation') {
    const searching = { ...draft, searching: true, schoolId: null, classId: null, grade: null, classIds: [] }
    return <CornerLink testId="onboarding-not-your-school" onClick={() => goTo('find-school', searching)}>Not Your School?</CornerLink>
  }
  if (step === 'friend') return <CornerLink testId="onboarding-skip" onClick={() => finish('/', { path: 'solo' })}>Go to Home</CornerLink>
  if (step === 'find-school' && arrival.kind === 'general' && arrival.schoolOnly) {
    return <CornerLink testId="onboarding-not-now" onClick={() => leave('/')}>Not Now</CornerLink>
  }
  return null
}
