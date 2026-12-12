export type OnboardingStatus = 'not_started' | 'in_progress' | 'done' | 'skipped'
export type OnboardingStep = 1 | 2 | 3 | 4 | 5
/** Meet Sema, pick a subject, try one question, keep your progress, then the route in. */
export const ONBOARDING_STEP_COUNT = 5
export type OnboardingGoal = 'explore' | 'practice' | 'brush-up' | 'build'

export interface OnboardingState {
  status: OnboardingStatus
  step: OnboardingStep
  subject: string | null
  goal: OnboardingGoal | null
  triedPrompt: boolean
}

export interface OnboardingGoalOption {
  id: OnboardingGoal
  label: string
  detail: string
}

export const ONBOARDING_GOALS: readonly OnboardingGoalOption[] = Object.freeze([
  {
    id: 'explore',
    label: 'Explore a new topic',
    detail: 'See how an idea works from first principles.',
  },
  {
    id: 'practice',
    label: 'Build a steady habit',
    detail: 'Short interactive sessions a few times a week.',
  },
  {
    id: 'brush-up',
    label: 'Brush up on fundamentals',
    detail: 'Refresh core ideas by working through examples.',
  },
  {
    id: 'build',
    label: 'Solve real problems',
    detail: 'Jump into hands-on exercises right away.',
  },
])

export const DEFAULT_ONBOARDING_STATE: OnboardingState = Object.freeze({
  status: 'not_started',
  step: 1,
  subject: null,
  goal: null,
  triedPrompt: false,
})

const VALID_STATUSES = new Set<string>(['not_started', 'in_progress', 'done', 'skipped'])
const VALID_GOALS = new Set<string>(ONBOARDING_GOALS.map(item => item.id))

export function isOnboardingDone(state: OnboardingState): boolean {
  return state.status === 'done' || state.status === 'skipped'
}

export function normalizeOnboardingState(raw: unknown): OnboardingState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ONBOARDING_STATE }
  }
  const rec = raw as Record<string, unknown>
  const status: OnboardingStatus =
    typeof rec.status === 'string' && VALID_STATUSES.has(rec.status)
      ? (rec.status as OnboardingStatus)
      : DEFAULT_ONBOARDING_STATE.status
  const rawStep = typeof rec.step === 'number' ? Math.round(rec.step) : 1
  const step: OnboardingStep =
    rawStep === 2 || rawStep === 3 || rawStep === 4 || rawStep === 5 ? rawStep : 1
  const subject =
    typeof rec.subject === 'string' && rec.subject.trim().length > 0
      ? rec.subject.trim()
      : null
  const goal: OnboardingGoal | null =
    typeof rec.goal === 'string' && VALID_GOALS.has(rec.goal)
      ? (rec.goal as OnboardingGoal)
      : null
  const triedPrompt = typeof rec.triedPrompt === 'boolean' ? rec.triedPrompt : false

  return {
    status,
    step,
    subject,
    goal,
    triedPrompt,
  }
}
