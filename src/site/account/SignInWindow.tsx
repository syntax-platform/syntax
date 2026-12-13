import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SignIn, SignUp } from '@clerk/react'
import { RefreshCw, X } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { Sema, type SemaShapeName } from '../sema/Sema'
import { lockBodyScroll } from '../ui/dialog/scrollLock'
import { resolveBaseRedirectUrl, useAuthActions } from '../core/auth/clerkAuth'
import { clerkEmbedAppearance } from '../core/auth/clerkTheme'
import { logInfo, logWarn } from '../core/log'
import { signInProblem, startDemo, type SignInAvailability } from './accountState'
import {
  closeSignInWindow,
  finishSignInWindowClose,
  setSignInWindowTab,
  useSignInWindow,
  type SignInTab,
} from './signInWindowStore'
import { FRAME_CAP_PX, useCrtPresence, useFollowHeight } from './windowMotion'
import './signInWindow.css'

/**
 * The Sign In window (owner, 2026-12-09: "a massive rework", "an old-CRT-style
 * opening: a flash that spreads open into the window").
 *
 * One window for every way in. Its bar holds Sema, the Sign In / Sign Up
 * capsule and Close; below it Clerk's own sign-in or sign-up form, mounted
 * flat inside the window and styled through Clerk's appearance classes (see
 * plan/DECISIONS.md N48). When signing in cannot start (no account service
 * here, blocked, offline) the form's place says why, with a next step. On the
 * Dev site the demo account sits under a rule at the bottom.
 *
 * It opens like an old CRT turning on: a point of light flashes, stretches
 * into a line across the window's width, and the line opens into the window;
 * the content fades in last. It closes in reverse. Only transform, opacity
 * and clip-path move (signInWindow.css). The window's height follows its
 * content without a jump (windowMotion.ts).
 */
export interface SignInWindowProps {
  signIn: SignInAvailability
  demoAvailable: boolean
  semaShape?: SemaShapeName
  /** The demo started: the caller says so on screen. */
  onDemoStarted: () => void
}

const ACCOUNT_TABS: readonly CapsuleChoice<SignInTab>[] = [
  { value: 'sign-in', label: 'Sign In' },
  { value: 'sign-up', label: 'Sign Up' },
]

const DEMO_TAB: CapsuleChoice<SignInTab> = { value: 'demo', label: 'Demo' }

/** How long Clerk's form may take to appear before the window says it is not loading. */
export const CLERK_MOUNT_TIMEOUT_MS = 12_000
/**
 * A double click on Sign In opens the window and then hits this backdrop,
 * because the page behind is covered. Ignore that second press.
 */
export const BACKDROP_GRACE_MS = 500
const HEIGHT_KEY = 'syntax.sign-in.form-height.v1'
const DEFAULT_FORM_HEIGHT = { 'sign-in': 392, 'sign-up': 452 } as const
/** Two columns (signInWindow.css): the form is shorter, so it keeps its own height. */
const DEFAULT_WIDE_FORM_HEIGHT = { 'sign-in': 260, 'sign-up': 330 } as const
const WIDE_QUERY = '(min-width: 900px) and (min-height: 560px)'

function isWideWindow(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches
}

function heightSlot(tab: 'sign-in' | 'sign-up'): string {
  return isWideWindow() ? `${tab}:wide` : tab
}

function readFormHeight(tab: 'sign-in' | 'sign-up'): number {
  const fallback = isWideWindow() ? DEFAULT_WIDE_FORM_HEIGHT[tab] : DEFAULT_FORM_HEIGHT[tab]
  try {
    const raw = JSON.parse(localStorage.getItem(HEIGHT_KEY) ?? '{}') as Record<string, number>
    const value = raw[heightSlot(tab)]
    if (typeof value === 'number' && value >= 200 && value <= 900) return Math.round(value)
  } catch {
    // Fall back to the usual height.
  }
  return fallback
}

function writeFormHeight(tab: 'sign-in' | 'sign-up', height: number): void {
  try {
    const raw = JSON.parse(localStorage.getItem(HEIGHT_KEY) ?? '{}') as Record<string, number>
    raw[heightSlot(tab)] = Math.round(height)
    localStorage.setItem(HEIGHT_KEY, JSON.stringify(raw))
  } catch {
    // The next open reserves the usual height instead.
  }
}

function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  )
}

/** Everything else on the page stops taking focus and is hidden from screen readers. */
function setBackgroundInert(keep: HTMLElement): () => void {
  const siblings = Array.from(document.body.children).filter(
    (node): node is HTMLElement => node instanceof HTMLElement && node !== keep,
  )
  const snapshots = siblings.map(el => ({
    el,
    hadInert: el.hasAttribute('inert'),
    prevAriaHidden: el.getAttribute('aria-hidden'),
  }))
  for (const { el } of snapshots) {
    el.setAttribute('inert', '')
    el.setAttribute('aria-hidden', 'true')
  }
  return () => {
    for (const { el, hadInert, prevAriaHidden } of snapshots) {
      if (!hadInert) el.removeAttribute('inert')
      if (prevAriaHidden === null) el.removeAttribute('aria-hidden')
      else el.setAttribute('aria-hidden', prevAriaHidden)
    }
  }
}

export function SignInWindow({ signIn, demoAvailable, semaShape, onDemoStarted }: SignInWindowProps) {
  const win = useSignInWindow()
  const auth = useAuthActions()
  const presence = useCrtPresence(win.open, finishSignInWindowClose)
  const [mountFailed, setMountFailed] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)
  const [greet, setGreet] = useState(0)
  /** Sema smiles after a real sign-in, then the window closes. Not for the demo. */
  const [smile, setSmile] = useState(false)
  const openedSignedOut = useRef(false)
  /** The Demo tab stays in the row only while it is shrinking away with the highlight. */
  const demoHeldRef = useRef(false)
  const [demoHeld, setDemoHeld] = useState(false)
  const [demoWidth, setDemoWidth] = useState<number | null>(null)
  const [demoLeaving, setDemoLeaving] = useState(false)
  const leaveTimer = useRef(0)
  const leaveFrame = useRef(0)
  const portalRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const midRef = useRef<HTMLSpanElement>(null)
  const bottomRef = useRef<HTMLSpanElement>(null)
  const titleId = useId()
  /** When this opening became visible, so a double click cannot dismiss it. */
  const openedAtRef = useRef(0)
  const openSeenRef = useRef(false)
  if (win.open) {
    if (!openSeenRef.current) {
      openSeenRef.current = true
      openedAtRef.current = performance.now()
    }
  } else {
    openSeenRef.current = false
  }

  // Clerk's form shows when the account service is here and not known to be broken.
  const clerkUsable =
    auth.isClerkActive && (signIn === 'ready' || signIn === 'loading') && !mountFailed
  const problem = mountFailed ? signInProblem('unavailable') : signInProblem(signIn)
  const problemKind: SignInAvailability | null = mountFailed ? 'unavailable' : problem ? signIn : null

  useFollowHeight(
    { stage: stageRef, surface: surfaceRef, mid: midRef, bottom: bottomRef },
    presence.present,
  )

  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current)
      window.cancelAnimationFrame(leaveFrame.current)
    },
    [],
  )

  // Each opening starts clean, and Sema blinks hello.
  useEffect(() => {
    if (!win.open) return
    setMountFailed(false)
    setDemoError(null)
    setGreet(n => n + 1)
  }, [win.open])

  // Signed in: Sema smiles, then the window closes. Opening while already
  // signed in just closes. The demo does not smile.
  useEffect(() => {
    if (!win.open) {
      setSmile(false)
      openedSignedOut.current = false
      return
    }
    if (!auth.isSignedIn) {
      openedSignedOut.current = true
      return
    }
    if (!openedSignedOut.current) {
      closeSignInWindow('signed-in')
      return
    }
    setSmile(true)
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => closeSignInWindow('signed-in'), reduce ? 0 : 900)
    return () => window.clearTimeout(timer)
  }, [win.open, auth.isSignedIn])

  // A problem shown is a problem logged, with the step offered.
  useEffect(() => {
    if (!win.open || !problemKind) return
    logWarn('auth', 'auth.sign_in_problem_shown', 'The Sign In window explained why sign-in cannot start.', {
      kind: problemKind,
    })
  }, [win.open, problemKind])

  // While open: page behind inert, scroll locked, Escape closes, focus comes back after.
  useEffect(() => {
    if (!win.open) return
    const portal = portalRef.current
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const unlockScroll = lockBodyScroll()
    const restoreInert = portal ? setBackgroundInert(portal) : () => {}
    // The shell takes focus until Clerk's field is in the window, then the
    // caret moves there. Later keystrokes are left where the person put them.
    const placeFocus = () => {
      const host = surfaceRef.current
      if (!host) return
      const active = document.activeElement
      const stillAtShell = !active || active === document.body || active === host
      if (!stillAtShell) return
      const field = host.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')
      if (field) field.focus({ preventScroll: true })
      else host.focus({ preventScroll: true })
    }
    placeFocus()
    const focusWatch = new MutationObserver(placeFocus)
    if (surfaceRef.current) {
      focusWatch.observe(surfaceRef.current, { childList: true, subtree: true })
    }
    const stopFocusWatch = window.setTimeout(() => focusWatch.disconnect(), CLERK_MOUNT_TIMEOUT_MS)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      closeSignInWindow('escape')
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      focusWatch.disconnect()
      window.clearTimeout(stopFocusWatch)
      restoreInert()
      unlockScroll()
      if (prevFocus?.isConnected) prevFocus.focus({ preventScroll: true })
    }
  }, [win.open])

  const onMountTimeout = useCallback(() => {
    logWarn('auth', 'auth.sign_in_form_timeout', "Clerk's sign-in form did not appear in time.", {
      timeoutMs: CLERK_MOUNT_TIMEOUT_MS,
      offline: typeof navigator !== 'undefined' && navigator.onLine === false,
    })
    setMountFailed(true)
  }, [])

  if (!presence.present || typeof document === 'undefined') return null

  const close = (reason: string) => closeSignInWindow(reason)
  const isSignUp = win.tab === 'sign-up'
  const isDemo = win.tab === 'demo'
  const showDemoTab = demoAvailable && (isDemo || demoHeld || demoHeldRef.current)
  const tabChoices = showDemoTab ? [...ACCOUNT_TABS, DEMO_TAB] : ACCOUNT_TABS
  const tabValue: SignInTab = isDemo ? 'demo' : isSignUp ? 'sign-up' : 'sign-in'

  const clearDemoLeave = () => {
    window.clearTimeout(leaveTimer.current)
    window.cancelAnimationFrame(leaveFrame.current)
    demoHeldRef.current = false
    setDemoHeld(false)
    setDemoLeaving(false)
    setDemoWidth(null)
  }

  const chooseTab = (next: SignInTab) => {
    if (next === 'demo') {
      clearDemoLeave()
      setSignInWindowTab(next)
      return
    }
    if (isDemo) {
      const el = document.querySelector<HTMLElement>('[data-testid="sign-in-tabs"] [data-choice="demo"]')
      const reduce =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reduce && el) {
        demoHeldRef.current = true
        setDemoHeld(true)
        setDemoWidth(el.offsetWidth)
        setDemoLeaving(false)
        window.clearTimeout(leaveTimer.current)
        window.cancelAnimationFrame(leaveFrame.current)
        leaveFrame.current = window.requestAnimationFrame(() => {
          setDemoLeaving(true)
          leaveTimer.current = window.setTimeout(() => {
            demoHeldRef.current = false
            setDemoHeld(false)
            setDemoLeaving(false)
            setDemoWidth(null)
          }, 220)
        })
      }
    }
    setSignInWindowTab(next)
  }

  const offerDemo = () => {
    startTheDemo()
  }

  const startTheDemo = () => {
    const result = startDemo('sign-in-window')
    if (result.ok) {
      close('demo')
      onDemoStarted()
      return
    }
    setDemoError(
      result.reason === 'storage'
        ? 'This browser would not save a copy of your progress, so the demo did not start. Nothing was changed.'
        : result.reason === 'signed-in'
          ? 'Sign out first to try the demo account.'
          : 'The demo account is only on the Dev site.',
    )
  }

  return createPortal(
    <div
      ref={portalRef}
      className="sx-sw-backdrop"
      data-state={presence.state}
      data-sx-portal="true"
      data-testid="sign-in-window-backdrop"
      onMouseDown={event => {
        if (event.target !== event.currentTarget || !win.open) return
        if (performance.now() - openedAtRef.current < BACKDROP_GRACE_MS) return
        // Without this, the click that follows lands on the page and focus is lost.
        event.preventDefault()
        close('backdrop')
      }}
    >
      <div ref={stageRef} className="sx-sw-stage" data-state={presence.state}>
        <span className="sx-sw-beam" aria-hidden="true" />
        <div ref={presence.setNode} className="sx-sw-crt" data-state={presence.state}>
          <div
            ref={surfaceRef}
            className="sx-sw-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-state={presence.state}
            data-tab={win.tab}
            data-testid="sign-in-window"
          >
            <span className="sx-sw-frame" aria-hidden="true" style={{ ['--sw-cap' as string]: `${FRAME_CAP_PX}px` }}>
              <span className="sx-sw-frame-top" />
              <span ref={midRef} className="sx-sw-frame-mid" />
              <span ref={bottomRef} className="sx-sw-frame-bottom" />
            </span>
            <span className="sx-sw-flash" aria-hidden="true" />
            <div className="sx-sw-body">
              <div className="sx-sw-bar">
                <span className="sx-sw-sema" aria-hidden="true">
                  <Sema
                    variant="full"
                    size={40}
                    shape={semaShape}
                    state={smile ? 'bobbing' : undefined}
                    expression={smile ? 'excited' : problemKind && !isDemo ? 'curious' : isSignUp ? 'excited' : 'happy'}
                    blinkKey={greet + (smile ? 1 : 0)}
                    followCursor={false}
                    interactive={false}
                    decorative={true}
                  />
                </span>
                <h2 id={titleId} className="sx-sw-visually-hidden">
                  {isDemo ? 'Try the demo' : isSignUp ? 'Sign Up for Syntax' : 'Sign In to Syntax'}
                </h2>
                <div
                  className="sx-sw-tabrow"
                  style={demoWidth != null ? { ['--sw-demo-w' as string]: `${demoWidth}px` } : undefined}
                >
                  {clerkUsable || demoAvailable ? (
                    <CapsuleControl
                      className={demoLeaving ? 'sx-sw-tabs is-demo-leaving' : demoWidth != null ? 'sx-sw-tabs is-demo-held' : 'sx-sw-tabs'}
                      choices={tabChoices}
                      value={tabValue}
                      onChange={chooseTab}
                      ariaLabel={showDemoTab ? 'Sign In, Sign Up, or Demo' : 'Sign In or Sign Up'}
                      testId="sign-in-tabs"
                    />
                  ) : (
                    <span className="sx-sw-bar-title" aria-hidden="true">
                      {isSignUp ? 'Sign Up' : 'Sign In'}
                    </span>
                  )}
                  <button
                    type="button"
                    className="sx-icon-btn sx-sw-close"
                    aria-label="Close"
                    data-testid="sign-in-close"
                    onClick={() => close('close-button')}
                  >
                    <X size={22} strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="sx-sw-main">
                {isDemo && demoAvailable ? (
                  <div className="sx-sw-demo-land" data-testid="sign-in-demo-tab">
                    <p className="sx-sw-problem-title">Sample courses and progress.</p>
                    <p className="sx-sw-problem-body">Nothing you do is kept.</p>
                    <button
                      type="button"
                      className="sx-sw-pill is-raised sx-sw-demo-start"
                      data-testid="sign-in-option-demo"
                      onClick={startTheDemo}
                    >
                      <span>Start the Demo</span>
                    </button>
                  </div>
                ) : clerkUsable && win.tab !== 'demo' ? (
                  <ClerkForm key={win.tab} tab={win.tab === 'sign-up' ? 'sign-up' : 'sign-in'} onTimeout={onMountTimeout} />
                ) : problem && problemKind ? (
                  <ProblemPanel
                    kind={problemKind}
                    title={problem.title}
                    body={problem.body}
                    onClose={() => close('problem-close')}
                  />
                ) : null}
                {demoError ? (
                  <p className="sx-sw-demo-error" role="alert" data-testid="sign-in-demo-error">
                    {demoError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
        {demoAvailable && (
          <button
            type="button"
            className="sx-sw-demo-seat"
            data-testid="sign-in-bubble"
            aria-label="Syntax Dev Demo"
            onClick={offerDemo}
          >
            <span className="sx-sw-demo-mark">Syntax Dev</span>
            <span className="sx-sw-demo-mini">Demo</span>
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}

interface ProblemPanelProps {
  kind: SignInAvailability
  title: string
  body: string
  onClose: () => void
}

/** Why signing in cannot start, and the one thing to do about it. */
function ProblemPanel({ kind, title, body, onClose }: ProblemPanelProps) {
  const next: { label: string; icon?: ReactNode; testId: string; onPress: () => void } =
    kind === 'unavailable'
      ? {
          label: 'Try Again',
          icon: <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />,
          testId: 'sign-in-retry',
          onPress: () => {
            logInfo('auth', 'auth.sign_in_retry', 'Reloading to try sign-in again.')
            window.location.reload()
          },
        }
      : {
          label: kind === 'offline' ? 'Close' : 'Keep Learning',
          testId: 'sign-in-problem-close',
          onPress: onClose,
        }
  return (
    <div className="sx-sw-problem" data-testid="sign-in-problem" data-kind={kind} role="status">
      <p className="sx-sw-problem-title">{title}</p>
      <p className="sx-sw-problem-body">{body}</p>
      {kind === 'offline' && (
        <p className="sx-sw-problem-body">This window carries on by itself when you're back online.</p>
      )}
      <button type="button" className="sx-sw-pill is-raised" data-testid={next.testId} onClick={next.onPress}>
        {next.icon}
        <span>{next.label}</span>
      </button>
    </div>
  )
}

interface ClerkFormProps {
  tab: 'sign-in' | 'sign-up'
  onTimeout: () => void
}

/**
 * Clerk's own form, mounted flat in the window. Until Clerk has drawn it, a
 * placeholder of the height it had last time holds its place, so nothing jumps
 * and no unstyled frame shows; the form then fades in.
 */
function ClerkForm({ tab, onTimeout }: ClerkFormProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const reserved = useMemo(() => readFormHeight(tab), [tab])
  const redirectUrl = useMemo(() => resolveBaseRedirectUrl(), [])
  const appearance = useMemo(() => clerkEmbedAppearance({ autoFocus: !isCoarsePointer() }), [])
  const onTimeoutRef = useRef(onTimeout)
  onTimeoutRef.current = onTimeout

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const startedAt = performance.now()
    let done = false
    const check = () => {
      if (done) return
      const root = host.querySelector<HTMLElement>('.sx-ck-root')
      if (!root || root.offsetParent === null) return
      done = true
      setMounted(true)
      logInfo('auth', 'auth.sign_in_form_shown', "Clerk's form is in the window.", {
        tab,
        ms: Math.round(performance.now() - startedAt),
      })
      window.requestAnimationFrame(() => writeFormHeight(tab, root.offsetHeight))
    }
    const observer = new MutationObserver(check)
    observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })
    check()
    const timer = window.setTimeout(() => {
      if (!done) onTimeoutRef.current()
    }, CLERK_MOUNT_TIMEOUT_MS)
    return () => {
      done = true
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [tab])

  const fallback = (
    <div className="sx-sw-placeholder" style={{ height: reserved }} data-testid="sign-in-form-loading" role="status" aria-label="Loading sign-in">
      <span className="sx-sw-ph-line is-title" />
      <span className="sx-sw-ph-line is-sub" />
      <span className="sx-sw-ph-block" />
      <span className="sx-sw-ph-rule" />
      <span className="sx-sw-ph-block" />
      <span className="sx-sw-ph-block is-accent" />
    </div>
  )

  return (
    <div ref={hostRef} className="sx-sw-clerk" data-mounted={mounted || undefined} data-testid="sign-in-clerk">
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
