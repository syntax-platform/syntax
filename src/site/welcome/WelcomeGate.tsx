import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SignIn, SignUp, useUser } from '@clerk/react'
import { Check, RefreshCw } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { clerkEmbedAppearance } from '../core/auth/clerkTheme'
import { DEVICE_OWNER_KEY } from '../core/auth/clerkAuth'
import { logInfo, logWarn } from '../core/log'
import type { SemaLookPoint } from '../sema/Sema'
import { loadSitePrefs } from '../settings/settingsModel'
import { Key } from '../ui/key'
import { signInProblem, type SignInAvailability } from '../account/accountState'
import { WELCOME_TAB_EVENT } from '../core/dev/devStateFlags'
import { clearReturnRoute, isClerkStep, keepArrivalRoute, logKeptArrival, readReturnRoute, routeOfHash } from './returnPath'
import { enterAfterLoad, holdWelcome, releaseWelcome } from './welcomeStore'
import { WelcomeStage } from './WelcomeStage'
import type { WelcomeSemaMove } from './WelcomeSema'
import { getStudentState } from '../v3/studentStore'
import { describeArrivalStrip, type ArrivalStripInfo } from '../onboarding/arrivalLink'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'

/**
 * Full-screen Sign-In gate (EXPERIENCE.md section 3).
 * Syntax is only for people with an account; nobody sees any other page signed out.
 */
type Tab = 'sign-up' | 'sign-in'

const TABS: readonly CapsuleChoice<Tab>[] = [
  { value: 'sign-up', label: 'Sign Up' },
  { value: 'sign-in', label: 'Sign In' },
]

const TAB_KEY = 'syntax.welcome.tab.v1'
export const FORM_TIMEOUT_MS = 12_000

function hadAccountHere(): boolean {
  try {
    return localStorage.getItem(DEVICE_OWNER_KEY) !== null
  } catch {
    return false
  }
}

function firstTab(): Tab {
  try {
    const kept = sessionStorage.getItem(TAB_KEY)
    if (kept === 'sign-in' || kept === 'sign-up') return kept
  } catch {
    // Fall through.
  }
  return hadAccountHere() ? 'sign-in' : 'sign-up'
}

function keepTab(tab: Tab): void {
  try {
    sessionStorage.setItem(TAB_KEY, tab)
  } catch {
    // A return from Google or Apple opens on the usual tab instead.
  }
}

function pageAddress(hash: string): string {
  return `${window.location.pathname}${window.location.search}${hash}`
}

function doneAddress(): string {
  return `${window.location.origin}${pageAddress('#/')}`
}

export interface WelcomeGateProps {
  signIn: SignInAvailability
  demoAvailable: boolean
  channelLabel: string | null
  isClerkActive: boolean
}

export function WelcomeGate({ signIn, demoAvailable, channelLabel, isClerkActive }: WelcomeGateProps) {
  if (!isClerkActive || signIn === 'not-configured') {
    return <WelcomeGateUnavailable channelLabel={channelLabel} />
  }
  return <WelcomeGateClerk signIn={signIn} demoAvailable={demoAvailable} channelLabel={channelLabel} />
}

/**
 * When sign-in is not available on this build (EXPERIENCE.md section 3):
 * plain message with no Sign Up, Sign In, or Open the Demo controls.
 */
function WelcomeGateUnavailable({ channelLabel }: { channelLabel: string | null }) {
  const [showSema] = useState(() => loadSitePrefs().showSema)
  const [move, setMove] = useState<WelcomeSemaMove>('wake')
  const [moveKey, setMoveKey] = useState(0)
  const problem = signInProblem('not-configured')!

  const [arrival] = useState(() => keepArrivalRoute(window.location.hash))
  useEffect(() => {
    logKeptArrival(arrival)
    logInfo('welcome', 'welcome.shown', 'Showed the sign-in screen (sign-in unavailable).', { mode: 'not-configured' })
  }, [arrival])

  useLayoutEffect(() => {
    holdWelcome()
    return () => releaseWelcome()
  }, [])

  const arrivalStrip = useMemo(
    () => describeArrivalStrip(arrival?.route ?? readReturnRoute()),
    [arrival],
  )

  return (
    <WelcomeStage
      move={move}
      moveKey={moveKey}
      lookAt={null}
      pageKey="unavailable"
      foldable={false}
      channelLabel={channelLabel}
      showSema={showSema}
      onArrived={() => {
        if (move === 'wake') {
          setMove('idle')
          setMoveKey(k => k + 1)
        }
      }}
    >
      {arrivalStrip && <ArrivalContextStrip info={arrivalStrip} />}
      <div className="sx-wel-problem" role="alert" data-testid="welcome-not-available">
        <h2 className="sx-wel-problem-title">{problem.title}</h2>
        <p className="sx-wel-problem-body">{problem.body}</p>
      </div>
    </WelcomeStage>
  )
}

function ArrivalContextStrip({ info }: { info: ArrivalStripInfo }) {
  if (info.kind === 'class-link') {
    return (
      <div className="sx-wel-arrival-strip" data-testid="welcome-arrival-strip">
        <SchoolCrest school={info.school} size={24} />
        <span className="sx-wel-arrival-label">
          {info.cls.name} · {info.teacher.name}
        </span>
        <span className="sx-wel-arrival-code">{info.cls.code}</span>
      </div>
    )
  }
  if (info.kind === 'school') {
    return (
      <div className="sx-wel-arrival-strip" data-testid="welcome-arrival-strip">
        <SchoolCrest school={info.school} size={24} />
        <span className="sx-wel-arrival-label">{info.school.name}</span>
        <span className="sx-wel-arrival-check" aria-label="Official School">
          <Check size={11} strokeWidth={3} aria-hidden="true" />
        </span>
      </div>
    )
  }
  return (
    <div className="sx-wel-arrival-strip" data-testid="welcome-arrival-strip">
      <TeacherAvatar avatar={info.friend.avatar} name={info.friend.name} size={28} />
      <span className="sx-wel-arrival-label">
        {info.friend.name} sent you {info.lessonTitle}
      </span>
    </div>
  )
}

function WelcomeGateClerk({
  signIn,
  channelLabel,
}: {
  signIn: SignInAvailability
  demoAvailable: boolean
  channelLabel: string | null
}) {
  const { user, isLoaded } = useUser()
  const isSignedIn = Boolean(user)
  const [tab, setTab] = useState<Tab>(firstTab)
  const [showSema] = useState(() => loadSitePrefs().showSema)
  const [move, setMove] = useState<WelcomeSemaMove>('wake')
  const [moveKey, setMoveKey] = useState(0)
  const [lookAt, setLookAt] = useState<SemaLookPoint | null>(null)
  const [formFailed, setFormFailed] = useState(false)
  const [formShown, setFormShown] = useState(false)
  const finishedRef = useRef(false)

  const play = useCallback((next: WelcomeSemaMove) => {
    setMove(next)
    setMoveKey(k => k + 1)
  }, [])

  // Keep the arrival address (#/join/..., #/invite/..., #/course/...) while Clerk owns the hash.
  const [arrival] = useState(() => {
    const kept = keepArrivalRoute(window.location.hash)
    if (kept) {
      try {
        window.history.replaceState(window.history.state, '', pageAddress('#/'))
      } catch {
        // Clerk starts at its first step for an unknown address.
      }
    }
    return kept
  })
  useEffect(() => {
    logKeptArrival(arrival)
    logInfo('welcome', 'welcome.shown', 'Showed the sign-in screen.', { tab: firstTab() })
  }, [arrival])

  useLayoutEffect(() => {
    holdWelcome()
    return () => releaseWelcome()
  }, [])

  const finish = useCallback((path: string, reason: string) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const kept = readReturnRoute()
    const needsOnboarding =
      (reason === 'demo' || reason === 'signed-up') &&
      !getStudentState().onboardingDone &&
      import.meta.env.MODE !== 'test'
    const target = kept ?? (needsOnboarding ? '/welcome' : path)
    clearReturnRoute()
    logInfo('welcome', 'welcome.finished', 'Sign-in complete.', { reason, target, kept: Boolean(kept) })
    // Clerk's form sends any address it does not know (#/welcome, #/join/...) to the hosted
    // sign-up page the moment the address changes. So any address but its start is entered
    // after a fresh load (welcomeStore.enterAfterLoad); the demo flag and the session are kept.
    if (target !== '/' && import.meta.env.MODE !== 'test' && enterAfterLoad(target)) return
    try {
      window.history.replaceState(null, '', pageAddress(`#${target}`))
    } catch {
      window.location.hash = target
    }
    releaseWelcome()
  }, [])

  // One session everywhere: once signed in, enter directly with no pop-up.
  // A brand-new sign-up enters full-screen onboarding right away.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return
    const isFreshSignUp = Boolean(user.createdAt && Date.now() - user.createdAt.getTime() < 5 * 60 * 1000)
    finish('/', isFreshSignUp ? 'signed-up' : 'signed-in')
  }, [isLoaded, isSignedIn, user, finish])

  useEffect(() => {
    const onTabSwitch = (event: Event) => {
      const next = (event as CustomEvent<Tab>).detail
      if (next === 'sign-in' || next === 'sign-up') {
        keepTab(next)
        setFormFailed(false)
        setTab(next)
        play(next === 'sign-in' ? 'greet' : 'talk')
      }
    }
    window.addEventListener(WELCOME_TAB_EVENT, onTabSwitch)
    return () => window.removeEventListener(WELCOME_TAB_EVENT, onTabSwitch)
  }, [play])

  const chooseTab = (next: Tab) => {
    if (next === tab) return
    logInfo('welcome', 'welcome.tab', next === 'sign-in' ? 'Switched to Sign In.' : 'Switched to Sign Up.', { tab: next })
    keepTab(next)
    try {
      window.history.replaceState(window.history.state, '', pageAddress('#/'))
    } catch {
      // Clerk starts wherever the address says.
    }
    setFormFailed(false)
    setTab(next)
    play(next === 'sign-in' ? 'greet' : 'talk')
  }

  // Sema watches the active form field and looks curious on a validation error.
  const formRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = formRef.current
    if (!host) return
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof HTMLInputElement) setLookAt({ x: 0.85, y: 0.15 })
    }
    const onFocusOut = () => setLookAt(null)
    let hadError = false
    const errors = new MutationObserver(() => {
      const hasError = Boolean(host.querySelector('.sx-ck-error, .sx-ck-alert'))
      if (hasError && !hadError) play('curious')
      hadError = hasError
    })
    errors.observe(host, { childList: true, subtree: true })
    host.addEventListener('focusin', onFocusIn)
    host.addEventListener('focusout', onFocusOut)
    return () => {
      errors.disconnect()
      host.removeEventListener('focusin', onFocusIn)
      host.removeEventListener('focusout', onFocusOut)
    }
  }, [play])

  const problemKind: SignInAvailability | null = formFailed
    ? 'unavailable'
    : signIn === 'offline'
      ? 'offline'
      : signIn === 'unavailable' && !formShown
        ? 'unavailable'
        : null
  const problem = problemKind && !formShown ? signInProblem(problemKind) : null

  useEffect(() => {
    if (!problemKind) return
    logWarn('welcome', problemKind === 'offline' ? 'welcome.offline' : 'welcome.form_timeout', 'The sign-in screen explained why sign-in cannot start.', {
      kind: problemKind,
    })
  }, [problemKind])

  const arrivalStrip = useMemo(
    () => describeArrivalStrip(arrival?.route ?? readReturnRoute()),
    [arrival],
  )

  return (
    <WelcomeStage
      move={move}
      moveKey={moveKey}
      lookAt={lookAt}
      pageKey="account"
      foldable={true}
      channelLabel={channelLabel}
      showSema={showSema}
      onArrived={() => {
        if (move === 'wake') play(tab === 'sign-in' ? 'greet' : 'idle')
      }}
    >
      <div ref={formRef} className="sx-wel-account">
        {arrivalStrip && <ArrivalContextStrip info={arrivalStrip} />}
        <CapsuleControl
          className="sx-wel-tabs"
          choices={TABS}
          value={tab}
          onChange={chooseTab}
          ariaLabel="Sign Up or Sign In"
          testId="welcome-tabs"
        />
        {problem ? (
          <div className="sx-wel-problem" role="alert" data-testid="welcome-problem">
            <h2 className="sx-wel-problem-title">{problem.title}</h2>
            <p className="sx-wel-problem-body">{problem.body}</p>
            <Key
              size="small"
              width="words"
              data-testid="welcome-retry"
              onClick={() => {
                setFormFailed(false)
                window.location.reload()
              }}
            >
              <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
              Try Again
            </Key>
          </div>
        ) : (
          <ClerkForm
            key={tab}
            tab={tab}
            onShown={() => setFormShown(true)}
            onTimeout={() => setFormFailed(true)}
          />
        )}
      </div>
    </WelcomeStage>
  )
}

function ClerkForm({ tab, onShown, onTimeout }: { tab: Tab; onShown: () => void; onTimeout: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const redirectUrl = useMemo(() => doneAddress(), [])
  const appearance = useMemo(
    () =>
      clerkEmbedAppearance({
        autoFocus: typeof window.matchMedia === 'function' && !window.matchMedia('(pointer: coarse)').matches,
      }),
    [],
  )
  const onTimeoutRef = useRef(onTimeout)
  onTimeoutRef.current = onTimeout
  const onShownRef = useRef(onShown)
  onShownRef.current = onShown

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const startedAt = performance.now()
    let done = false
    const check = () => {
      if (done) return
      const drawn = host.querySelector<HTMLElement>('.sx-ck-root, input')
      if (!drawn || drawn.getClientRects().length === 0) return
      done = true
      observer.disconnect()
      setMounted(true)
      onShownRef.current()
      logInfo('welcome', 'welcome.form_shown', "Clerk's form is on the sign-in screen.", { tab, ms: Math.round(performance.now() - startedAt) })
    }
    const observer = new MutationObserver(check)
    observer.observe(host, { childList: true, subtree: true, attributes: true })
    check()
    const timer = window.setTimeout(() => {
      if (done) return
      logWarn('welcome', 'welcome.form_timeout', "Clerk's form did not appear in time.", {
        timeoutMs: FORM_TIMEOUT_MS,
        offline: navigator.onLine === false,
      })
      onTimeoutRef.current()
    }, FORM_TIMEOUT_MS)
    return () => {
      done = true
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [tab])

  useEffect(() => {
    const route = routeOfHash(window.location.hash)
    if (isClerkStep(route)) logInfo('auth', 'auth.sign_in_return', 'Back from the account service: finishing.', { step: route.split('?')[0], tab })
  }, [tab])

  const fallback = (
    <div className="sx-wel-placeholder" data-testid="welcome-form-loading" role="status" aria-label="Loading">
      <span className="sx-wel-ph is-title" />
      <span className="sx-wel-ph is-line" />
      <span className="sx-wel-ph is-block" />
      <span className="sx-wel-ph is-block" />
      <span className="sx-wel-ph is-block is-accent" />
    </div>
  )

  return (
    <div ref={hostRef} className="sx-wel-clerk" data-mounted={mounted || undefined} data-testid="welcome-form">
      {tab === 'sign-up' ? (
        <SignUp
          routing="hash"
          fallbackRedirectUrl={redirectUrl}
          signInFallbackRedirectUrl={redirectUrl}
          appearance={appearance}
          fallback={fallback}
        />
      ) : (
        <SignIn
          routing="hash"
          withSignUp={false}
          fallbackRedirectUrl={redirectUrl}
          signUpFallbackRedirectUrl={redirectUrl}
          appearance={appearance}
          fallback={fallback}
        />
      )}
    </div>
  )
}
