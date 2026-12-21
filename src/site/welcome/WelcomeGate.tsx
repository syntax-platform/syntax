import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useUser } from '@clerk/react'
import { signInProblem, type SignInAvailability } from '../account/accountState'
import { logInfo, logWarn } from '../core/log'
import { Key } from '../ui/key'
import { isSigningOut, useAuthActions } from '../core/auth/clerkAuth'
import { ClerkForm } from './ClerkForm'
import { clearReturnRoute, readReturnRoute, routeOfHash } from './returnPath'
import { setHash, useSignInAddress } from './useSignInAddress'
import { WelcomeLayout, WelcomeLoading, WelcomeMessage } from './WelcomeLayout'
import { isWelcomeDone } from './welcomeDone'
import { enterAfterLoad, holdWelcome, releaseWelcome } from './welcomeStore'

export interface WelcomeGateProps {
  signIn: SignInAvailability
  channelLabel: string | null
  isClerkActive: boolean
}

/** The sign-in screen. Syntax is for people with an account, so signed out this is all there is. */
export function WelcomeGate({ signIn, channelLabel, isClerkActive }: WelcomeGateProps) {
  if (!isClerkActive || signIn === 'not-configured') return <NoSignInHere channelLabel={channelLabel} />
  return <SignInScreen signIn={signIn} channelLabel={channelLabel} />
}

/**
 * This copy of Syntax has no account service (a fork, a local build), so there is nothing to press. On Dev
 * the key signs back in as Dev's own account, and a real one is there for testing signing in.
 */
function NoSignInHere({ channelLabel }: { channelLabel: string | null }) {
  const { signInAsDev, useRealAccount } = useAuthActions()
  useEffect(() => {
    logInfo('welcome', 'welcome.shown', 'Showed the sign-in screen (sign-in unavailable).', { mode: signInAsDev ? 'dev-account' : 'not-configured' })
  }, [signInAsDev])
  return (
    <WelcomeLayout channelLabel={channelLabel}>
      {signInAsDev ? (
        <WelcomeMessage
          title="Signed Out"
          body="This is Dev. Sign back in as the dev account to keep going."
          testId="welcome-dev"
          action={
            <>
              <Key width="full" data-testid="welcome-dev-sign-in" onClick={signInAsDev}>
                Sign In as the Dev Account
              </Key>
              {useRealAccount && (
                <p className="sx-wel-switch">
                  Testing signing in?
                  <button type="button" data-testid="welcome-use-real" onClick={useRealAccount}>
                    Use a Real Account
                  </button>
                </p>
              )}
            </>
          }
        />
      ) : (
        <WelcomeMessage {...signInProblem('not-configured')!} testId="welcome-not-available" />
      )}
    </WelcomeLayout>
  )
}

const FRESH_ACCOUNT_MS = 5 * 60 * 1000

/** A link to one thing (a course, a lesson to make or get), not just a tab of the site. It opens before any question. */
// An AI waiting for its approval (connect) is somewhere to go: the welcome questions can wait until after.
function leadsSomewhere(route: string): boolean {
  return /^\/(course|create|get|connect)(\/|\?|$)/.test(route)
}

function SignInScreen({ signIn, channelLabel }: { signIn: SignInAvailability; channelLabel: string | null }) {
  const { user } = useUser()
  const { form, choose } = useSignInAddress()
  const { signInAsDev } = useAuthActions()
  const [shown, setShown] = useState(false)
  const [failed, setFailed] = useState(false)
  const [entering, setEntering] = useState(false)
  const finished = useRef(false)

  useEffect(() => {
    logInfo('welcome', 'welcome.shown', 'Showed the sign-in screen.', { tab: form })
    // Only the form it opened on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The site stays behind this screen until it has said where to go.
  useLayoutEffect(() => {
    holdWelcome()
    return releaseWelcome
  }, [])

  const enter = useCallback((isNew: boolean) => {
    if (finished.current) return
    finished.current = true
    const kept = readReturnRoute()
    const asksFirst = isNew && !isWelcomeDone() && !(kept && leadsSomewhere(kept))
    const target = asksFirst ? '/welcome' : (kept ?? '/')
    clearReturnRoute()
    logInfo('welcome', 'welcome.finished', 'Sign-in complete.', { isNew, target, kept: Boolean(kept) })
    if (target !== '/') {
      setEntering(true)
      // Clerk's form answers the address until it is gone, so the address changes after a fresh load.
      if (import.meta.env.MODE !== 'test' && enterAfterLoad(target)) return
    }
    if (routeOfHash(window.location.hash) !== target) setHash(`#${target}`)
    releaseWelcome()
  }, [])

  useEffect(() => {
    if (user && !isSigningOut(user.id)) enter(Boolean(user.createdAt && Date.now() - user.createdAt.getTime() < FRESH_ACCOUNT_MS))
  }, [user, enter])

  const problemKind: SignInAvailability | null = failed
    ? navigator.onLine === false
      ? 'offline'
      : 'unavailable'
    : !shown && (signIn === 'offline' || signIn === 'unavailable')
      ? signIn
      : null
  const problem = problemKind && signInProblem(problemKind)
  useEffect(() => {
    if (problemKind) logWarn('welcome', 'welcome.cannot_sign_in', 'The sign-in screen explained why sign-in cannot start.', { kind: problemKind })
  }, [problemKind])

  if (entering || (user && !isSigningOut(user.id))) {
    return (
      <WelcomeLayout channelLabel={channelLabel}>
        <WelcomeLoading title="Opening Syntax" />
      </WelcomeLayout>
    )
  }

  if (problem) {
    return (
      <WelcomeLayout channelLabel={channelLabel}>
        <WelcomeMessage
          {...problem}
          testId="welcome-problem"
          action={
            <Key width="full" data-testid="welcome-retry" onClick={() => window.location.reload()}>
              Try Again
            </Key>
          }
        />
      </WelcomeLayout>
    )
  }

  const signingUp = form === 'sign-up'
  return (
    <WelcomeLayout channelLabel={channelLabel}>
      <div className="sx-wel-form">
        {/* Its own form each time, so nothing typed or half done in one shows in the other. */}
        <ClerkForm key={form} form={form} onShown={() => setShown(true)} onFailed={() => setFailed(true)} />
      </div>
      <p className="sx-wel-switch" data-testid="welcome-tabs">
        {signingUp ? 'Have an account?' : 'New to Syntax?'}
        <button type="button" onClick={() => choose(signingUp ? 'sign-in' : 'sign-up')}>
          {signingUp ? 'Sign In' : 'Create Account'}
        </button>
      </p>
      {signInAsDev && (
        <p className="sx-wel-switch">
          This is Dev.
          <button type="button" data-testid="welcome-use-dev" onClick={signInAsDev}>
            Use the Dev Account
          </button>
        </p>
      )}
    </WelcomeLayout>
  )
}
