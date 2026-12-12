import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Check, ChevronRight, Lightbulb } from 'lucide-react'
import { getNextLessonForCourse, getSiteCourses, type SiteCourse } from '../courses'
import { logInfo, logWarn } from '../core/log'
import type { SemaLookPoint } from '../sema/Sema'
import { Slot } from '../slots/Part'
import { findBundledCourse, startBundledCourse } from '../entryLinks'
import { Button } from '../ui/action'
import { Island } from '../ui/island'
import {
  getCategoriesVersion,
  listCategories,
  normalizeCategoryKey,
  resolveCategory,
  subscribeCategories,
} from '../ui/planet/categories'
import { Planet } from '../ui/planet/Planet'
import { startWelcomeFirstLesson } from '../welcome/welcomeData'
import {
  DEFAULT_ONBOARDING_STATE,
  ONBOARDING_GOALS,
  ONBOARDING_STEP_COUNT,
  type OnboardingGoal,
  type OnboardingState,
  type OnboardingStep,
} from './onboardingModel'
import { getOnboardingPrompt } from './onboardingPrompts'
import { OnboardingSema } from './OnboardingSema'
import './onboarding.css'

export interface OnboardingFlowProps {
  onboarding: OnboardingState
  onUpdateOnboarding: (next: OnboardingState) => boolean
  onNavigate: (path: string) => void
  onOpenSignIn: () => void
  /** Opens the Sign In window on Sign Up, from the step that offers to keep progress. */
  onOpenSignUp?: () => void
  isSignedIn: boolean
  seenAgainFromSettings?: boolean
  samplesOverride?: boolean
  showSema?: boolean
  storageUnavailableOverride?: boolean
}

interface RouteSuggestion {
  id: string
  title: string
  detail: string
  badge: string
  highlighted: boolean
  onSelect: () => void
}

function findMatchingCourse(
  subjectId: string | null,
  samplesOverride?: boolean,
): SiteCourse | null {
  if (!subjectId) return null
  const { allKnown } = getSiteCourses({ samples: samplesOverride })
  if (allKnown.length === 0) return null
  const target = normalizeCategoryKey(subjectId)
  return (
    allKnown.find(course => {
      if (!course.subject) return false
      return normalizeCategoryKey(course.subject) === target
    }) ?? null
  )
}

/** The leaving step fades out only where motion is wanted and can run. */
function canCrossfadeSteps(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readStoragePreviewFlag(): boolean {
  if (typeof window === 'undefined') return false
  const searchParams = new URLSearchParams(window.location.search)
  if (searchParams.get('onboardingPreview') === 'storage-unavailable') return true
  const rawHash = window.location.hash
  const qIdx = rawHash.indexOf('?')
  if (qIdx >= 0) {
    const hashParams = new URLSearchParams(rawHash.slice(qIdx + 1))
    if (hashParams.get('onboardingPreview') === 'storage-unavailable') return true
  }
  return false
}

export function OnboardingFlow({
  onboarding,
  onUpdateOnboarding,
  onNavigate,
  onOpenSignIn,
  onOpenSignUp,
  isSignedIn,
  seenAgainFromSettings = false,
  samplesOverride,
  showSema = true,
  storageUnavailableOverride = false,
}: OnboardingFlowProps) {
  const categoriesVersion = useSyncExternalStore(
    subscribeCategories,
    getCategoriesVersion,
    getCategoriesVersion,
  )
  const categories = useMemo(() => {
    void categoriesVersion
    return listCategories()
  }, [categoriesVersion])

  const initialResumed =
    !seenAgainFromSettings && onboarding.status === 'in_progress' && onboarding.step > 1

  const [step, setStep] = useState<OnboardingStep>(() =>
    seenAgainFromSettings ? 1 : initialResumed ? onboarding.step : 1,
  )
  // 'first' only for the step shown when the Welcome opens: its content
  // fades up once; later steps slide in from the side they come from.
  const [direction, setDirection] = useState<'first' | 'forward' | 'back'>('first')
  const [subject, setSubject] = useState<string | null>(onboarding.subject)
  const [goal, setGoal] = useState<OnboardingGoal | null>(onboarding.goal)
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null)
  const [hintOpen, setHintOpen] = useState(false)
  const [triedPrompt, setTriedPrompt] = useState<boolean>(onboarding.triedPrompt)
  const [resumedBanner, setResumedBanner] = useState<boolean>(initialResumed)
  const [storageWarning, setStorageWarning] = useState<boolean>(
    () => storageUnavailableOverride || readStoragePreviewFlag(),
  )
  const [lookAt, setLookAt] = useState<SemaLookPoint | null>({ x: 0.14, y: 0.08 })
  const [ackNonce, setAckNonce] = useState(0)
  const [ackOutcome, setAckOutcome] = useState<'neutral' | 'correct' | 'retry'>('neutral')

  // On every step change after the first render, start the new step at the
  // top of the page and move focus to its heading, so a long step (subject and
  // goal) never leaves the next one scrolled down and focus is never lost when
  // the pressed button unmounts.
  const pageRef = useRef<HTMLDivElement>(null)
  const shownStepRef = useRef(step)
  useEffect(() => {
    if (shownStepRef.current === step) return
    shownStepRef.current = step
    window.scrollTo({ top: 0 })
    const heading = pageRef.current?.querySelector<HTMLElement>('.sx-onb-title')
    heading?.focus({ preventScroll: true })
  }, [step])

  // The card's height follows the current step's height (measured), so a
  // step change or an opened hint grows or shrinks it smoothly.
  const panelRef = useRef<HTMLDivElement>(null)
  const [cardHeight, setCardHeight] = useState<number | null>(null)
  const [sizerReady, setSizerReady] = useState(false)
  useLayoutEffect(() => {
    const el = panelRef.current
    if (!el) return
    setCardHeight(el.offsetHeight)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setCardHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [step])
  useEffect(() => {
    if (sizerReady || cardHeight === null) return
    if (typeof requestAnimationFrame !== 'function') {
      setSizerReady(true)
      return
    }
    const frame = requestAnimationFrame(() => setSizerReady(true))
    return () => cancelAnimationFrame(frame)
  }, [cardHeight, sizerReady])

  // The step that is leaving: a still copy of its last frame fades out over
  // the new step, so the card is never drawn empty between them. It is a
  // plain DOM copy (ids and test ids removed, pictures copied), not a second
  // live step.
  const leavingHostRef = useRef<HTMLDivElement>(null)
  function showLeavingCopy(dir: 'forward' | 'back') {
    const live = panelRef.current
    const host = leavingHostRef.current
    if (!live || !host || !canCrossfadeSteps()) return
    const copy = live.cloneNode(true) as HTMLElement
    for (const node of [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('[id],[data-testid]'))]) {
      node.removeAttribute('id')
      node.removeAttribute('data-testid')
    }
    const from = live.querySelectorAll('canvas')
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
      const source = from[i]
      try {
        if (source && source.width > 0 && source.height > 0) canvas.getContext('2d')?.drawImage(source, 0, 0)
      } catch {
        // A picture that cannot be copied just fades out blank.
      }
    })
    copy.className = `sx-onb-step-panel is-leaving is-leaving-${dir}`
    copy.setAttribute('aria-hidden', 'true')
    copy.setAttribute('inert', '')
    host.replaceChildren(copy)
    window.setTimeout(() => copy.remove(), 260)
  }

  const loggedResumeRef = useRef(false)
  const loggedStorageRef = useRef(false)
  const loggedNoCourseKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (storageUnavailableOverride) {
      setStorageWarning(true)
    }
  }, [storageUnavailableOverride])

  useEffect(() => {
    if (initialResumed && !loggedResumeRef.current) {
      loggedResumeRef.current = true
      logInfo('onboarding', 'onboarding.resumed', `Resumed onboarding at step ${onboarding.step}.`, {
        step: onboarding.step,
        subject: onboarding.subject,
        goal: onboarding.goal,
      })
    }
  }, [initialResumed, onboarding.step, onboarding.subject, onboarding.goal])

  useEffect(() => {
    if (storageWarning && !loggedStorageRef.current) {
      loggedStorageRef.current = true
      logWarn(
        'onboarding',
        'onboarding.storage_unavailable',
        'Could not save onboarding progress because browser storage is unavailable.',
      )
    }
  }, [storageWarning])

  const prompt = useMemo(() => getOnboardingPrompt(subject), [subject])
  const selectedCategory = useMemo(
    () => (subject ? resolveCategory(subject) : null),
    [subject],
  )
  const matchingCourse = useMemo(
    () => findMatchingCourse(subject, samplesOverride),
    [subject, samplesOverride],
  )
  // With nothing on this device for the subject, one of Syntax's own courses can still be the first step.
  const bundledCourse = useMemo(() => (matchingCourse ? null : findBundledCourse(subject)), [matchingCourse, subject])

  // Signing up from the keep-your-progress step moves on to the route by itself.
  useEffect(() => {
    if (step === 4 && isSignedIn) goToStep(5, 'forward')
    // goToStep is a plain function of this render; only the step and the sign-in matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isSignedIn])

  useEffect(() => {
    if (step !== 5 || matchingCourse || bundledCourse) return
    const key = subject ?? 'none'
    if (loggedNoCourseKeyRef.current === key) return
    loggedNoCourseKeyRef.current = key
    logInfo(
      'onboarding',
      'onboarding.no_matching_course',
      'No installed or sample course matched the chosen subject.',
      { subject: subject ?? 'general' },
    )
  }, [step, matchingCourse, bundledCourse, subject])

  function persistState(next: OnboardingState): boolean {
    if (storageUnavailableOverride) {
      setStorageWarning(true)
      return false
    }
    const ok = onUpdateOnboarding(next)
    if (!ok) {
      setStorageWarning(true)
    } else {
      setStorageWarning(false)
    }
    return ok
  }

  function goToStep(nextStep: OnboardingStep, dir: 'forward' | 'back') {
    showLeavingCopy(dir)
    setDirection(dir)
    setStep(nextStep)
    setResumedBanner(false)
    if (nextStep === 3) {
      setSelectedChoiceId(null)
      setHintOpen(false)
    }
    persistState({
      status: 'in_progress',
      step: nextStep,
      subject,
      goal,
      triedPrompt,
    })
  }

  function handleBack() {
    if (step === 1) {
      if (seenAgainFromSettings) {
        onNavigate('/settings')
      }
      return
    }
    // Someone signed in never saw the keep-your-progress step, so Back skips it.
    const prevStep = (step === 5 && isSignedIn ? 3 : step - 1) as OnboardingStep
    goToStep(prevStep, 'back')
  }

  function handleSkip() {
    const nextState: OnboardingState = {
      status: 'skipped',
      step,
      subject,
      goal,
      triedPrompt,
    }
    persistState(nextState)
    logInfo('onboarding', 'onboarding.skipped', `Skipped onboarding at step ${step}.`, {
      step,
      subject,
      goal,
    })
    onNavigate('/')
  }

  function handleStartOver() {
    setResumedBanner(false)
    setSubject(null)
    setGoal(null)
    setSelectedChoiceId(null)
    setHintOpen(false)
    setTriedPrompt(false)
    setDirection('back')
    setStep(1)
    persistState({ ...DEFAULT_ONBOARDING_STATE })
    logInfo('onboarding', 'onboarding.restarted', 'Restarted onboarding from step 1.')
  }

  function handlePickSubject(categoryId: string, index: number, total: number) {
    setSubject(categoryId)
    const ratio = total > 1 ? index / (total - 1) : 0.5
    const lookX = Math.max(-0.65, Math.min(0.65, (ratio - 0.5) * 1.1))
    setLookAt({ x: lookX, y: 0.22 })
    setAckOutcome('neutral')
    setAckNonce(n => n + 1)
    persistState({
      status: 'in_progress',
      step: 2,
      subject: categoryId,
      goal,
      triedPrompt,
    })
  }

  function handlePickGoal(nextGoal: OnboardingGoal, index: number) {
    setGoal(nextGoal)
    const lookX = index % 2 === 0 ? -0.25 : 0.3
    setLookAt({ x: lookX, y: 0.34 })
    setAckOutcome('neutral')
    setAckNonce(n => n + 1)
    persistState({
      status: 'in_progress',
      step: 2,
      subject,
      goal: nextGoal,
      triedPrompt,
    })
  }

  function handleAnswerChoice(choiceId: string) {
    const isCorrect = choiceId === prompt.correctId
    setSelectedChoiceId(choiceId)
    setTriedPrompt(true)
    setAckOutcome(isCorrect ? 'correct' : 'retry')
    setAckNonce(n => n + 1)
    setLookAt({ x: 0, y: 0.18 })
    persistState({
      status: 'in_progress',
      step: 3,
      subject,
      goal,
      triedPrompt: true,
    })
    logInfo('onboarding', 'onboarding.prompt_answered', 'Answered onboarding sample prompt.', {
      subject: prompt.subjectId,
      correct: isCorrect,
    })
  }

  function completeAndNavigate(path: string, actionName: string) {
    persistState({
      status: 'done',
      step: 5,
      subject,
      goal,
      triedPrompt,
    })
    logInfo('onboarding', 'onboarding.completed', `Completed onboarding via ${actionName}.`, {
      subject,
      goal,
      triedPrompt,
      action: actionName,
    })
    onNavigate(path)
  }

  function completeWithCourse(course: SiteCourse) {
    persistState({
      status: 'done',
      step: 5,
      subject,
      goal,
      triedPrompt,
    })
    const nextLesson = getNextLessonForCourse(course)
    const lessonPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(nextLesson.lessonId)}`
    logInfo('onboarding', 'onboarding.completed', `Completed onboarding and opened "${course.name}".`, {
      subject,
      goal,
      triedPrompt,
      courseId: course.id,
      lessonId: nextLesson.lessonId,
    })
    startWelcomeFirstLesson(
      {
        sourceCourse: course,
        course: {
          id: course.id,
          name: course.name,
          subject: course.subject,
          author: course.author,
          completedLessons: course.progress.completedLessonIds.length,
          totalLessons: course.lessons.length,
          hasOpenedLesson: course.progress.lastOpenedLessonId !== null,
          lastOpenedAt: course.progress.lastOpenedAt,
          addedAt: course.addedAt,
          finishedAt: course.progress.finishedAt,
          hue: course.cover.hue,
          art: course.cover.art,
        },
        lessonId: nextLesson.lessonId,
        lessonTitle: nextLesson.lessonTitle,
        lessonPath,
        alreadyStarted: false,
      },
      onNavigate,
    )
  }

  const routeItems: RouteSuggestion[] = useMemo(() => {
    const items: RouteSuggestion[] = []
    if (matchingCourse) {
      const nextLesson = getNextLessonForCourse(matchingCourse)
      items.push({
        id: 'matching-course',
        title: matchingCourse.name,
        detail: `Start with "${nextLesson.lessonTitle}"`,
        badge: 'First step',
        highlighted: true,
        onSelect: () => completeWithCourse(matchingCourse),
      })
      items.push({
        id: 'add-courses',
        title: 'Add courses from a file or link',
        detail: 'Bring in any Syntax course or tool on this device.',
        badge: 'Next',
        highlighted: false,
        onSelect: () => completeAndNavigate('/add', 'add-courses'),
      })
    } else if (bundledCourse) {
      items.push({
        id: 'bundled-course',
        title: bundledCourse.name,
        detail: bundledCourse.firstLesson ? `Start with "${bundledCourse.firstLesson}"` : 'Start the first lesson.',
        badge: 'First step',
        highlighted: true,
        onSelect: () =>
          startBundledCourse(bundledCourse.id)
            ? completeAndNavigate(`/course/${encodeURIComponent(bundledCourse.id)}`, 'bundled-course')
            : completeAndNavigate('/add', 'add-courses'),
      })
      items.push({
        id: 'add-courses',
        title: 'Add courses from a file or link',
        detail: 'Bring in any Syntax course on this device.',
        badge: 'Next',
        highlighted: false,
        onSelect: () => completeAndNavigate('/add', 'add-courses'),
      })
    } else {
      items.push({
        id: 'add-courses',
        title: 'Add a Course',
        detail: 'Install a course from a file or link to start learning.',
        badge: 'First step',
        highlighted: true,
        onSelect: () => completeAndNavigate('/add', 'add-courses'),
      })
      items.push({
        id: 'change-subject',
        title: 'Pick another subject',
        detail: 'Switch your starting topic and try another quick question.',
        badge: 'Adjust',
        highlighted: false,
        onSelect: () => goToStep(2, 'back'),
      })
    }
    items.push({
      id: 'go-home',
      title: 'Go to Home',
      detail: 'Look around first and start a course when you like.',
      badge: 'Later',
      highlighted: false,
      onSelect: () => completeAndNavigate('/', 'go-home'),
    })
    return items
  }, [matchingCourse, bundledCourse, subject, goal, triedPrompt])

  const answeredCorrectly = selectedChoiceId === prompt.correctId
  const canContinueStep2 = Boolean(subject)

  // One step's content.
  function renderStepBody(view: OnboardingStep) {
    return (
      <>
            {view === 1 && (
              <div className="sx-onb-step-body">
                <p className="sx-onb-kicker">Meet Sema</p>
                <h1 className="sx-onb-title" tabIndex={-1}>Learn by working things out.</h1>
                <p className="sx-onb-copy">
                  I am Sema, your companion on Syntax. Every lesson is something you try yourself,
                  at your own pace. Free, and no account needed.
                </p>
                <div className="sx-onb-actions">
                  <Button
                    variant="primary"
                    onClick={() => goToStep(2, 'forward')}
                    data-testid="onboarding-step1-start"
                  >
                    <span>Get started</span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {view === 2 && (
              <div className="sx-onb-step-body">
                <p className="sx-onb-kicker">Pick a starting point</p>
                <h1 className="sx-onb-title" tabIndex={-1}>What would you like to explore first?</h1>
                <p className="sx-onb-copy">
                  Choose a subject and an optional goal. You can change both anytime.
                </p>

                <div
                  className="sx-onb-subject-grid"
                  role="radiogroup"
                  aria-label="Subject"
                  data-testid="onboarding-subject-grid"
                >
                  {categories.map((cat, idx) => {
                    const selected = subject === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`sx-onb-choice-btn sx-pressable${selected ? ' is-selected' : ''}`}
                        data-testid={`onboarding-subject-${cat.id}`}
                        onClick={() => handlePickSubject(cat.id, idx, categories.length)}
                      >
                        <Planet
                          category={cat.id}
                          size={28}
                          highlighted={selected}
                          paused={true}
                        />
                        <span className="sx-onb-choice-label">{cat.name}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="sx-onb-goal-block">
                  <h2 className="sx-onb-subheading">What brings you here?</h2>
                  <div
                    className="sx-onb-goal-grid"
                    role="radiogroup"
                    aria-label="Goal"
                    data-testid="onboarding-goal-grid"
                  >
                    {ONBOARDING_GOALS.map((item, idx) => {
                      const selected = goal === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`sx-onb-goal-btn sx-pressable${selected ? ' is-selected' : ''}`}
                          data-testid={`onboarding-goal-${item.id}`}
                          onClick={() => handlePickGoal(item.id, idx)}
                        >
                          <span className="sx-onb-goal-label">{item.label}</span>
                          <span className="sx-onb-goal-detail">{item.detail}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="sx-onb-actions">
                  <Button
                    variant="primary"
                    disabled={!canContinueStep2}
                    onClick={() => goToStep(3, 'forward')}
                    data-testid="onboarding-step2-continue"
                  >
                    <span>Continue</span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {view === 3 && (
              <div className="sx-onb-step-body">
                <p className="sx-onb-kicker">
                  Try one thing{selectedCategory ? ` · ${selectedCategory.name}` : ''}
                </p>
                <h1 className="sx-onb-title" tabIndex={-1}>{prompt.question}</h1>

                <div
                  className="sx-onb-prompt-choices"
                  role="radiogroup"
                  aria-label="Answer choices"
                  data-testid="onboarding-prompt-choices"
                >
                  {prompt.choices.map(choice => {
                    const isPicked = selectedChoiceId === choice.id
                    const isCorrect = isPicked && choice.id === prompt.correctId
                    const isWrong = isPicked && choice.id !== prompt.correctId
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        role="radio"
                        aria-checked={isPicked}
                        className={`sx-onb-answer-btn sx-pressable${isPicked ? ' is-selected' : ''}${isCorrect ? ' is-correct' : ''}${isWrong ? ' is-retry' : ''}`}
                        data-testid={`onboarding-answer-${choice.id}`}
                        onClick={() => handleAnswerChoice(choice.id)}
                      >
                        <span>{choice.label}</span>
                        {isCorrect && <Check size={18} strokeWidth={2.5} aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>

                {selectedChoiceId && (
                  <p
                    className={`sx-onb-feedback${answeredCorrectly ? ' is-correct' : ' is-retry'}`}
                    role="status"
                    data-testid="onboarding-prompt-feedback"
                  >
                    {answeredCorrectly ? prompt.correctFeedback : prompt.retryFeedback}
                  </p>
                )}

                <div className="sx-onb-hint-wrap">
                  <button
                    type="button"
                    className="sx-onb-hint-toggle sx-pressable"
                    aria-expanded={hintOpen}
                    data-testid="onboarding-hint-toggle"
                    onClick={() => setHintOpen(open => !open)}
                  >
                    <Lightbulb size={16} strokeWidth={2} aria-hidden="true" />
                    <span>{hintOpen ? 'Hide hint' : 'Need a hint?'}</span>
                  </button>
                  {hintOpen && (
                    <p className="sx-onb-hint-text" data-testid="onboarding-hint-text">
                      {prompt.hint}
                    </p>
                  )}
                </div>

                <div className="sx-onb-actions">
                  <Button
                    variant="primary"
                    onClick={() => goToStep(isSignedIn ? 5 : 4, 'forward')}
                    data-testid="onboarding-step3-continue"
                  >
                    <span>Continue</span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {view === 4 && (
              <div className="sx-onb-step-body" data-testid="onboarding-signup-step">
                <p className="sx-onb-kicker">Keep your progress</p>
                <h1 className="sx-onb-title" tabIndex={-1}>
                  Want Syntax to remember where you are?
                </h1>
                <p className="sx-onb-signup-copy">
                  An account keeps your courses and answers on every phone and computer you use.
                </p>
                <ul className="sx-onb-signup-points">
                  <li>
                    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                    <span>Pick up where you stopped, on any device</span>
                  </li>
                  <li>
                    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                    <span>Free, with no card needed</span>
                  </li>
                </ul>
                <div className="sx-onb-actions sx-onb-signup-actions">
                  <Button variant="primary" onClick={onOpenSignUp ?? onOpenSignIn} data-testid="onboarding-signup">
                    <span>Sign Up</span>
                  </Button>
                  <Button
                    variant="quiet"
                    onClick={() => goToStep(5, 'forward')}
                    data-testid="onboarding-signup-later"
                  >
                    <span>Sign Up Later</span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {view === 5 && (
              <div className="sx-onb-step-body">
                <p className="sx-onb-kicker">Your route</p>
                <h1 className="sx-onb-title" tabIndex={-1}>
                  {matchingCourse || bundledCourse
                    ? `Ready for ${selectedCategory?.name ?? 'your first course'}.`
                    : 'You are all set.'}
                </h1>

                {!matchingCourse && !bundledCourse && (
                  <p className="sx-onb-no-course" role="status" data-testid="onboarding-no-course">
                    No {selectedCategory ? `${selectedCategory.name} ` : ''}courses are installed on
                    this device yet. Add one from a file or link to begin.
                  </p>
                )}

                <ol className="sx-onb-route-list" data-testid="onboarding-route-list">
                  {routeItems.map(item => (
                    <li key={item.id} className="sx-onb-route-item">
                      <button
                        type="button"
                        className={`sx-onb-route-btn sx-pressable${item.highlighted ? ' is-highlighted' : ''}`}
                        data-testid={`onboarding-route-${item.id}`}
                        onClick={item.onSelect}
                      >
                        <span className="sx-onb-route-copy">
                          <span className="sx-onb-route-badge">{item.badge}</span>
                          <span className="sx-onb-route-title">{item.title}</span>
                          <span className="sx-onb-route-detail">{item.detail}</span>
                        </span>
                        <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
      </>
    )
  }

  return (
    <div
      ref={pageRef}
      className="sx-onb-page"
      aria-label="Welcome to Syntax"
      data-testid="page-welcome"
      data-onboarding-step={step}
    >
      {seenAgainFromSettings && (
        <div className="sx-onb-seen-again" data-testid="welcome-seen-again">
          <a
            href="#/settings"
            className="sx-onb-back-settings sx-pressable"
            aria-label="Back to Settings"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/settings')
            }}
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            <span>Back to Settings</span>
          </a>
          <span className="sx-onb-seen-note">This is what a newcomer sees.</span>
        </div>
      )}

      {/* Top progress and Skip/Back controls */}
      <div className="sx-onb-topbar">
        <div className="sx-onb-topbar-left">
          {step > 1 ? (
            <Button
              variant="quiet"
              size="compact"
              onClick={handleBack}
              data-testid="onboarding-back"
              aria-label="Go back to previous step"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
              <span>Back</span>
            </Button>
          ) : (
            <span className="sx-onb-step-label" data-testid="onboarding-step-label">
              Step {step} of {ONBOARDING_STEP_COUNT}
            </span>
          )}
        </div>

        <ol
          className="sx-onb-progress"
          aria-label={`Step ${step} of ${ONBOARDING_STEP_COUNT}`}
          data-testid="onboarding-progress"
        >
          {([1, 2, 3, 4, 5] as const).map(num => (
            <li
              key={num}
              className={`sx-onb-progress-seg${num <= step ? ' is-filled' : ''}${num === step ? ' is-current' : ''}`}
              aria-current={num === step ? 'step' : undefined}
            />
          ))}
        </ol>

        <div className="sx-onb-topbar-right">
          <Button
            variant="quiet"
            size="compact"
            onClick={handleSkip}
            data-testid="onboarding-skip"
          >
            Skip
          </Button>
        </div>
      </div>

      {/* Unusual case notices: storage unavailable & resumed after reload */}
      {storageWarning && (
        <div
          className="sx-onb-notice"
          role="status"
          data-testid="onboarding-storage-warning"
        >
          <p className="sx-onb-notice-text">
            Browser storage is unavailable, so your choices will only last for this visit.
          </p>
          <div className="sx-onb-notice-actions">
            <Button
              variant="outline"
              size="compact"
              onClick={() => {
                persistState({
                  status: 'in_progress',
                  step,
                  subject,
                  goal,
                  triedPrompt,
                })
              }}
              data-testid="onboarding-storage-retry"
            >
              Try saving again
            </Button>
            <Button
              variant="quiet"
              size="compact"
              onClick={() => setStorageWarning(false)}
              data-testid="onboarding-storage-dismiss"
            >
              Continue without saving
            </Button>
          </div>
        </div>
      )}

      {resumedBanner && (
        <div className="sx-onb-notice" role="status" data-testid="onboarding-resumed">
          <p className="sx-onb-notice-text">
            Picked up where you left off at step {step} of {ONBOARDING_STEP_COUNT}.
          </p>
          <div className="sx-onb-notice-actions">
            <Button
              variant="outline"
              size="compact"
              onClick={handleStartOver}
              data-testid="onboarding-start-over"
            >
              Start over
            </Button>
          </div>
        </div>
      )}

      {/* Main onboarding layout: persistent Sema stage + animated step card */}
      <div className="sx-onb-layout">
        {showSema && (
          <div className="sx-onb-sema-rail" data-testid="welcome-sema">
            <OnboardingSema
              step={step}
              lookAt={lookAt}
              ackNonce={ackNonce}
              ackOutcome={ackOutcome}
            />
          </div>
        )}

        <Island as="section" className="sx-onb-card">
          <div
            className="sx-onb-card-sizer"
            data-ready={sizerReady ? 'true' : undefined}
            style={cardHeight === null ? undefined : { height: cardHeight }}
          >
          <div
            key={`step-${step}`}
            ref={panelRef}
            className={`sx-onb-step-panel is-${direction}`}
            data-testid={`onboarding-step-${step}`}
          >
            {renderStepBody(step)}
          </div>
          <div ref={leavingHostRef} className="sx-onb-leaving-host" aria-hidden="true" />
          </div>
        </Island>
      </div>

      {/* Quiet footer links (no Open library button, no search button) */}
      <footer className="sx-onb-foot">
        <p className="sx-onb-foot-line">
          Have a course as a file or a link?{' '}
          <a
            href="#/add"
            className="sx-onb-foot-link"
            data-testid="welcome-add-link"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              completeAndNavigate('/add', 'footer-add')
            }}
          >
            Add it
          </a>
        </p>

        {!isSignedIn && (
          <p className="sx-onb-foot-line" data-testid="welcome-signin-line">
            Used Syntax before?{' '}
            <button
              type="button"
              className="sx-onb-foot-link"
              data-testid="welcome-signin-link"
              onClick={onOpenSignIn}
            >
              Sign In
            </button>
          </p>
        )}
      </footer>

      <Slot id="welcome.end@1" model={{}} className="sx-onb-end-slot" />
    </div>
  )
}
