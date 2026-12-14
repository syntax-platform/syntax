import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SignIn, SignUp, useUser } from '@clerk/react'
import { RefreshCw } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { CourseCover } from '../components/CourseCover'
import { clerkEmbedAppearance } from '../core/auth/clerkTheme'
import { ACCOUNT_LOCAL_JOINED_EVENT, DEVICE_OWNER_KEY, takeLocalJoined, takeSignedOutNote } from '../core/auth/clerkAuth'
import { logInfo, logWarn } from '../core/log'
import type { SemaLookPoint } from '../sema/Sema'
import { loadSitePrefs } from '../settings/settingsModel'
import { Slot } from '../slots/Part'
import { Key } from '../ui/key'
import { signInProblem, startDemo, type SignInAvailability } from '../account/accountState'
import { AGE_METADATA_KEY, readAgeAnswer, rememberAgeAnswer, type AgeAnswer } from './ageAnswer'
import { clearReturnRoute, isClerkStep, keepArrivalRoute, logKeptArrival, readReturnRoute, routeOfHash } from './returnPath'
import { getFirstLesson, startFirstLesson } from './welcomeData'
import { holdWelcome, releaseWelcome } from './welcomeStore'
import { WelcomeStage } from './WelcomeStage'
import type { WelcomeSemaMove } from './WelcomeSema'

/**
 * The way in (plan/blueprints/onboarding-v2.md, DECISIONS N87): the welcome, then an account,
 * then You're In, the one age question and the first lesson. Shown instead of the whole site while
 * nobody is signed in, wherever accounts are set up. It is the only place to sign in or sign up.
 */
type Tab = 'sign-up' | 'sign-in'
type Moment = 'account' | 'in' | 'age' | 'first'

const TABS: readonly CapsuleChoice<Tab>[] = [
  { value: 'sign-up', label: 'Sign Up' },
  { value: 'sign-in', label: 'Sign In' },
]

const TAB_KEY = 'syntax.welcome.tab.v1'
/** How long Clerk's form may take to appear before the welcome says it is not loading. */
export const FORM_TIMEOUT_MS = 12_000
/** You're In stays this long before the next moment. */
const IN_MS = 1600
/** An account made this recently is new: it gets the age question and the first lesson. */
const NEW_ACCOUNT_MS = 30 * 60 * 1000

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

/** Where Clerk goes when it is done: this page, at "#/", which changes nothing but the hash. */
function doneAddress(): string {
  return `${window.location.origin}${pageAddress('#/')}`
}

/** What Sema says for each of Clerk's steps. */
function bubbleFor(tab: Tab, route: string): string {
  const step = route.replace(/^\/+/, '').split(/[/?]/)[0] ?? ''
  if (step === 'verify-email-address' || step === 'verify') return 'Check your email for a code.'
  if (step === 'factor-one' || step === 'factor-two') return 'Nearly there.'
  if (step === 'continue') return 'Nearly there.'
  if (step === 'protect-check') return "Just checking you're a person."
  if (step === 'reset-password') return 'Choose a new password.'
  return tab === 'sign-in' ? 'Welcome back!' : "Hi, I'm Sema."
}

export interface WelcomeGateProps {
  signIn: SignInAvailability
  demoAvailable: boolean
  channelLabel: string | null
}

export function WelcomeGate({ signIn, demoAvailable, channelLabel }: WelcomeGateProps) {
  const { user, isLoaded } = useUser()
  // Signed in exactly when Clerk has a user.
  const isSignedIn = Boolean(user)
  const [tab, setTab] = useState<Tab>(firstTab)
  const [moment, setMoment] = useState<Moment>('account')
  // Just signed out in this tab: the first thing Sema says.
  const [signedOutNow] = useState(takeSignedOutNote)
  const [joined, setJoined] = useState(false)
  // Settings are kept on the device, so Show Sema off holds here too.
  const [showSema] = useState(() => loadSitePrefs().showSema)
  const [route, setRoute] = useState(() => routeOfHash(window.location.hash))
  const [move, setMove] = useState<WelcomeSemaMove>('wake')
  const [moveKey, setMoveKey] = useState(0)
  const [burstKey, setBurstKey] = useState(0)
  const [lookAt, setLookAt] = useState<SemaLookPoint | null>(null)
  const [formFailed, setFormFailed] = useState(false)
  // Clerk's form has been drawn: proof that signing in can work here. Nothing replaces it after.
  const [formShown, setFormShown] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)
  const sawFormRef = useRef(false)
  const finishedRef = useRef(false)

  const play = useCallback((next: WelcomeSemaMove) => {
    setMove(next)
    setMoveKey(k => k + 1)
  }, [])

  // Before the form mounts: an address inside Syntax is kept for after the account, and the form
  // starts at its first step. It writes no React state and logs nothing, so it is safe while drawing.
  const [arrival] = useState(() => {
    const kept = keepArrivalRoute(window.location.hash)
    if (kept) {
      try {
        window.history.replaceState(window.history.state, '', pageAddress('#/'))
      } catch {
        // Clerk shows its first step for an address it does not know.
      }
    }
    return kept
  })
  useEffect(() => {
    logKeptArrival(arrival)
    logInfo('welcome', 'welcome.shown', 'Showed the welcome.', { tab: firstTab() })
  }, [arrival])

  // The welcome holds the screen from its first frame until it says where to go.
  useLayoutEffect(() => {
    holdWelcome()
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(routeOfHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onHash)
    }
  }, [])

  // Clerk answered "nobody is signed in": the person is here to use the form.
  useEffect(() => {
    if (isLoaded && !isSignedIn) sawFormRef.current = true
  }, [isLoaded, isSignedIn])

  const finish = useCallback((path: string, reason: string) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const kept = readReturnRoute()
    const target = kept ?? path
    clearReturnRoute()
    logInfo('welcome', 'welcome.finished', 'The welcome is done.', { reason, target, kept: Boolean(kept) })
    try {
      window.history.replaceState(null, '', pageAddress(`#${target}`))
    } catch {
      window.location.hash = target
    }
    releaseWelcome()
  }, [])

  // An account appeared.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user || moment !== 'account') return
    if (!sawFormRef.current) {
      // Already signed in (another tab, or the session outlived this device's note of it): no ceremony.
      finish('/', 'already-signed-in')
      return
    }
    logInfo('welcome', 'welcome.signed_in', "You're In.", { tab })
    setMoment('in')
    play('cheer')
    setBurstKey(k => k + 1)
  }, [isLoaded, isSignedIn, user, moment, tab, finish, play])

  // Progress from this device joined the new account: You're In says so, once.
  useEffect(() => {
    if (moment !== 'in') return
    const onJoined = () => {
      if (takeLocalJoined()) setJoined(true)
    }
    onJoined()
    window.addEventListener(ACCOUNT_LOCAL_JOINED_EVENT, onJoined)
    return () => window.removeEventListener(ACCOUNT_LOCAL_JOINED_EVENT, onJoined)
  }, [moment])

  const isNewAccount = Boolean(user?.createdAt && Date.now() - user.createdAt.getTime() < NEW_ACCOUNT_MS)

  // After You're In: the age question once, then the first lesson for a new account, else Home.
  useEffect(() => {
    if (moment !== 'in' || !user) return
    const timer = window.setTimeout(() => {
      if (!readAgeAnswer(user.id)) {
        setMoment('age')
        play('talk')
        return
      }
      if (isNewAccount && !readReturnRoute()) {
        setMoment('first')
        play('talk')
        return
      }
      finish('/', isNewAccount ? 'link' : 'returning')
    }, IN_MS)
    return () => window.clearTimeout(timer)
  }, [moment, user, isNewAccount, finish, play])

  const answerAge = useCallback(
    (answer: AgeAnswer) => {
      if (!user) return
      rememberAgeAnswer(user.id, answer, 'asked')
      void user
        .reload()
        .then(() =>
          user.update({ unsafeMetadata: { ...(user.unsafeMetadata ?? {}), [AGE_METADATA_KEY]: answer } }),
        )
        .catch(err => {
          logWarn('welcome', 'welcome.age_not_on_account', 'The age answer is on this device; the account will be asked again.', {
            reason: err instanceof Error ? err.message : String(err),
          })
        })
      if (isNewAccount && !readReturnRoute()) {
        setMoment('first')
        play('talk')
      } else {
        finish('/', 'age-answered')
      }
    },
    [user, isNewAccount, finish, play],
  )

  const chooseTab = (next: Tab) => {
    if (next === tab) return
    logInfo('welcome', 'welcome.tab', next === 'sign-in' ? 'Switched to Sign In.' : 'Switched to Sign Up.', { tab: next })
    keepTab(next)
    // The other form starts at its first step.
    try {
      window.history.replaceState(window.history.state, '', pageAddress('#/'))
    } catch {
      // Clerk starts wherever the address says.
    }
    setRoute('/')
    setFormFailed(false)
    setTab(next)
    // Sign In gets Sema's widest smile.
    play(next === 'sign-in' ? 'greet' : 'talk')
  }

  const tryDemo = () => {
    const result = startDemo('welcome')
    if (result.ok) {
      finish('/', 'demo')
      return
    }
    setDemoError(
      result.reason === 'storage'
        ? 'This browser would not save a copy of your progress, so the demo did not start. Nothing was changed.'
        : 'The demo account is only on the Dev site.',
    )
  }

  // Sema looks at the field being typed in, and gets curious at an error.
  const formRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = formRef.current
    if (!host || moment !== 'account') return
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
  }, [moment, play])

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
    logWarn('welcome', problemKind === 'offline' ? 'welcome.offline' : 'welcome.form_timeout', 'The welcome explained why signing in cannot start.', {
      kind: problemKind,
    })
  }, [problemKind])

  const firstLesson = useMemo(() => (moment === 'first' ? getFirstLesson() : null), [moment])
  const name = user?.firstName?.trim() || null

  let bubble = bubbleFor(tab, route)
  if (signedOutNow && moment === 'account' && route === '/' && tab === 'sign-in') bubble = 'Signed out. See you soon.'
  if (moment === 'in') bubble = name ? `You're in, ${name}!` : "You're in!"
  if (moment === 'in' && joined) bubble = `${bubble} Your progress came with you.`
  if (moment === 'age') bubble = 'One quick thing.'
  if (moment === 'first') bubble = "Let's try one. It takes a minute."

  return (
    <WelcomeStage
      bubble={bubble}
      move={move}
      moveKey={moveKey}
      lookAt={lookAt}
      burstKey={burstKey}
      pageKey={moment}
      foldable={moment === 'account'}
      channelLabel={channelLabel}
      showSema={showSema}
      showTry={moment === 'account'}
      onArrived={() => {
        if (move === 'wake') play(tab === 'sign-in' ? 'greet' : 'idle')
      }}
    >
      {moment === 'account' && (
        <div ref={formRef} className="sx-wel-account">
          <p className="sx-wel-required-note" data-testid="welcome-required-note">
            Sign in or create a free account to get started.
          </p>
          <CapsuleControl
            className="sx-wel-tabs"
            choices={TABS}
            value={tab}
            onChange={chooseTab}
            ariaLabel="Sign Up or Sign In"
            testId="welcome-tabs"
          />
          {problem ? (
            <div className="sx-wel-problem" role="status" data-testid="welcome-problem" data-kind={problemKind ?? undefined}>
              <p className="sx-wel-problem-title">{problem.title}</p>
              <p className="sx-wel-problem-body">
                {problemKind === 'offline'
                  ? 'Connect to the internet to sign in. This page carries on by itself when you are back online.'
                  : 'Something on this network or browser may be blocking it, such as a content blocker or a school network.'}
              </p>
              {problemKind !== 'offline' && (
                <Key
                  tone="quiet"
                  width="words"
                  size="small"
                  data-testid="welcome-retry"
                  onClick={() => {
                    logInfo('welcome', 'welcome.retry', 'Reloading to try signing in again.')
                    window.location.reload()
                  }}
                >
                  <RefreshCw size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>Try Again</span>
                </Key>
              )}
            </div>
          ) : (
            <>
              {problemKind === 'offline' && (
                <p className="sx-wel-offline-line" role="status" data-testid="welcome-offline-line">
                  You're offline. Connect to the internet to carry on.
                </p>
              )}
              <ClerkForm key={tab} tab={tab} onShown={() => setFormShown(true)} onTimeout={() => setFormFailed(true)} />
            </>
          )}
          {demoAvailable && (
            <div className="sx-wel-demo">
              <button type="button" className="sx-wel-demo-btn" data-testid="welcome-demo" onClick={tryDemo}>
                Try the Demo Account
              </button>
              <span className="sx-wel-demo-note">Dev only. Sample courses, nothing is kept.</span>
              {demoError && (
                <p className="sx-wel-demo-error" role="alert">
                  {demoError}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {moment === 'in' && <div className="sx-wel-in" aria-hidden="true" />}

      {moment === 'age' && (
        <div className="sx-wel-age" data-testid="welcome-age">
          <h2 className="sx-wel-moment-title">Are You 16 or Older?</h2>
          <p className="sx-wel-moment-line">We ask once, to know what we may keep on your account.</p>
          <div className="sx-wel-age-keys">
            <Key width="full" data-testid="welcome-age-yes" onClick={() => answerAge('16-or-older')}>
              Yes
            </Key>
            <Key tone="quiet" width="full" data-testid="welcome-age-no" onClick={() => answerAge('under-16')}>
              No
            </Key>
          </div>
        </div>
      )}

      {moment === 'first' && (
        <div className="sx-wel-first" data-testid="welcome-first">
          {firstLesson ? (
            <>
              <div className="sx-wel-first-cover">
                <CourseCover course={firstLesson.course} size="card" showBadgeSlot={false} showProgressLine={false} />
              </div>
              <p className="sx-wel-first-course">{firstLesson.sourceCourse.name}</p>
              <h2 className="sx-wel-moment-title">{firstLesson.lessonTitle}</h2>
              <Key width="full" data-testid="welcome-start" onClick={() => finish(startFirstLesson(firstLesson), 'first-lesson')}>
                Start
              </Key>
            </>
          ) : (
            <h2 className="sx-wel-moment-title">Your Library is ready.</h2>
          )}
          <div className="sx-wel-first-more">
            <Key tone="quiet" width="full" size="small" data-testid="welcome-look-around" onClick={() => finish('/library', 'look-around')}>
              Look Around First
            </Key>
            <button type="button" className="sx-wel-link" data-testid="welcome-make" onClick={() => finish('/create', 'make')}>
              I'm Here to Make Courses
            </button>
          </div>
          <Slot id="welcome.end@1" model={{}} className="sx-wel-slot" />
        </div>
      )}
    </WelcomeStage>
  )
}

/**
 * Clerk's own form, flat inside the form's page. Its steps live in the address after "#", which
 * the welcome owns while it is up. Until Clerk has drawn it a placeholder holds its place.
 */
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
      // Shown once Clerk has drawn a field or its card with a size. Firefox reveals the card by a
      // class, not a style, so every attribute change is watched until then.
      const drawn = host.querySelector<HTMLElement>('.sx-ck-root, input')
      if (!drawn || drawn.getClientRects().length === 0) return
      done = true
      observer.disconnect()
      setMounted(true)
      onShownRef.current()
      logInfo('welcome', 'welcome.form_shown', "Clerk's form is on the welcome.", { tab, ms: Math.round(performance.now() - startedAt) })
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

  // A Clerk step in the address when the page opened (back from Google or Apple) is logged once.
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
