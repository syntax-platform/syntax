// The approval screen an AI's sign-in opens (OAuth, server/src/oauth.ts sends the person to #/connect with
// the request in the address). The person is already signed in here: signed out, the sign-in screen comes
// first and returns to this address. Continue or Cancel goes to the server, which answers with where the
// AI app is waiting; after a brief confirmation beat and fade-out, the browser goes there. Nothing is
// decided on this screen without the server.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Check } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { useAccountState } from '../account/accountState'
import { useAuthActions } from '../core/auth/clerkAuth'
import { callServer } from '../core/server'
import { logInfo, logWarn } from '../core/log'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Key } from '../ui/key'
import { keepArrivalRoute } from '../welcome/returnPath'
import './connect.css'

type ReadyPhase = 'idle' | 'approving' | 'declining' | 'confirmed' | 'leaving'

type Ask =
  | { status: 'reading' }
  | {
      status: 'ready'
      app: string
      phase: ReadyPhase
      redirectTo: string | null
      inlineError: string | null
    }
  /** `retry`: trying again here could work (a dropped connection). Otherwise only the AI app can start again. */
  | { status: 'failed'; say: string; retry: boolean }

/** What the server found wrong with the AI app's request, in the person's words (server/src/oauth.ts). */
const PROBLEMS: Record<string, string> = {
  invalid_client: "Syntax doesn't know this AI app, or its sign-in has expired. Go back to your AI app and add Syntax again.",
}
const OTHER_PROBLEM =
  "Your AI app asked to connect in a way Syntax can't use. Go back to it and connect again. If this keeps happening, the app may not work with Syntax yet."

const OAUTH_FIELDS = [
  'client_id',
  'redirect_uri',
  'response_type',
  'code_challenge',
  'code_challenge_method',
  'state',
  'scope',
  'resource',
]

const CONFIRM_BEAT_MS = 320
const CONFIRM_BEAT_REDUCED_MS = 120
const LEAVE_FADE_MS = 240
const LEAVE_FADE_REDUCED_MS = 120

/** Safely parses an http or https origin from redirect_uri for the quiet footnote. */
export function parseRedirectOrigin(raw: string | null): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.origin === 'null' ? null : parsed.origin
  } catch {
    return null
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function SyntaxHeroBadge({ failed = false }: { failed?: boolean }) {
  if (failed) {
    return (
      <div className="sx-connect-badge" data-tone="failed" aria-hidden="true">
        <AlertCircle size={30} strokeWidth={2} />
      </div>
    )
  }
  return (
    <div className="sx-connect-badge" aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none">
        <path
          d="M43 19H27a9 9 0 0 0 0 18h10a4 4 0 0 1 0 8H20v6h17a10 10 0 0 0 0-20H27a3 3 0 0 1 0-6h16z"
          fill="currentColor"
        />
      </svg>
    </div>
  )
}

export function ConnectPage() {
  const search = useSearch()
  const rawQuery = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(rawQuery)
  const clientId = params.get('client_id') ?? ''
  const problem = params.get('problem')
  const redirectOrigin = parseRedirectOrigin(params.get('redirect_uri'))
  const [, navigate] = useLocation()
  const [ask, setAsk] = useState<Ask>({ status: 'reading' })
  const [attempt, setAttempt] = useState(0)
  const [switching, setSwitching] = useState(false)
  const redirectedRef = useRef(false)

  // Right after signing up, the session is still being made: ask only once the account is settled
  // and signed in, and again if it changes (a question sent mid-sign-in is refused as signed out).
  const { settled, account } = useAccountState()
  const auth = useAuthActions()
  const shown = useShownPicture(account)
  const accountId = settled ? (account?.uid ?? null) : undefined

  const finishRedirect = useCallback((url: string) => {
    if (redirectedRef.current) return
    redirectedRef.current = true
    window.location.assign(url)
  }, [])

  useEffect(() => {
    let alive = true
    redirectedRef.current = false
    if (problem) {
      logWarn('connect', 'connect.request_refused', "The server refused the AI app's request to connect.", { problem })
      setAsk({ status: 'failed', say: PROBLEMS[problem] ?? OTHER_PROBLEM, retry: false })
      return
    }
    if (accountId === undefined) return
    if (!clientId) {
      logWarn('connect', 'connect.no_request', 'The connect screen opened without an AI app asking.')
      setAsk({ status: 'failed', say: 'No AI app is asking to connect. Start again from your AI app.', retry: false })
      return
    }
    setAsk({ status: 'reading' })
    void callServer<{ name: string }>('GET', `/api/connect/app?client_id=${encodeURIComponent(clientId)}`).then(reply => {
      if (!alive) return
      if (reply.ok) {
        setAsk({
          status: 'ready',
          app: reply.value.name,
          phase: 'idle',
          redirectTo: null,
          inlineError: null,
        })
      } else {
        logWarn('connect', 'connect.app_unknown', 'The AI app asking to connect could not be read.', {
          why: reply.why,
          status: reply.status,
        })
        setAsk({
          status: 'failed',
          say: reply.status === 404 ? PROBLEMS.invalid_client! : reply.say,
          retry: reply.status !== 404,
        })
      }
    })
    return () => {
      alive = false
    }
  }, [clientId, accountId, problem, attempt])

  // Brief confirmation beat before fading the card out.
  useEffect(() => {
    if (ask.status !== 'ready' || ask.phase !== 'confirmed') return
    const beatMs = prefersReducedMotion() ? CONFIRM_BEAT_REDUCED_MS : CONFIRM_BEAT_MS
    const timer = window.setTimeout(() => {
      setAsk(prev => (prev.status === 'ready' && prev.phase === 'confirmed' ? { ...prev, phase: 'leaving' } : prev))
    }, beatMs)
    return () => window.clearTimeout(timer)
  }, [ask.status, ask.status === 'ready' ? ask.phase : null])

  // Safe fallback timer so navigation always completes even if animationend does not fire (such as in tests).
  useEffect(() => {
    if (ask.status !== 'ready' || ask.phase !== 'leaving' || !ask.redirectTo) return
    const target = ask.redirectTo
    const fadeMs = prefersReducedMotion() ? LEAVE_FADE_REDUCED_MS : LEAVE_FADE_MS
    const timer = window.setTimeout(() => finishRedirect(target), fadeMs + 20)
    return () => window.clearTimeout(timer)
  }, [ask.status, ask.status === 'ready' ? ask.phase : null, ask.status === 'ready' ? ask.redirectTo : null, finishRedirect])

  const answer = async (allow: boolean) => {
    if (ask.status !== 'ready' || ask.phase !== 'idle' || switching) return
    setAsk(prev =>
      prev.status === 'ready'
        ? { ...prev, phase: allow ? 'approving' : 'declining', inlineError: null }
        : prev,
    )
    const body: Record<string, unknown> = { allow }
    for (const field of OAUTH_FIELDS) if (params.has(field)) body[field] = params.get(field)
    const reply = await callServer<{ redirect: string }>('POST', '/api/connect', body)
    if (!reply.ok) {
      logWarn('connect', 'connect.answer_refused', 'The server did not take the answer to connect an AI.', {
        status: reply.status,
      })
      const retryable = reply.status === 0 || reply.status >= 500 || reply.why === 'signed-out'
      if (retryable) {
        setAsk(prev =>
          prev.status === 'ready'
            ? { ...prev, phase: 'idle', inlineError: reply.say }
            : prev,
        )
      } else {
        setAsk({ status: 'failed', say: reply.say, retry: false })
      }
      return
    }
    logInfo(
      'connect',
      allow ? 'connect.allowed' : 'connect.declined',
      allow ? 'Allowed an AI app to connect.' : 'Declined an AI app.',
    )
    setAsk(prev =>
      prev.status === 'ready'
        ? {
            ...prev,
            phase: allow ? 'confirmed' : 'leaving',
            redirectTo: reply.value.redirect,
            inlineError: null,
          }
        : prev,
    )
  }

  const canSwitch = Boolean(account && (auth.isClerkActive || auth.useRealAccount))

  const handleSwitchAccount = async () => {
    if (ask.status !== 'ready' || ask.phase !== 'idle' || switching) return
    setSwitching(true)
    const returnHash = rawQuery ? `#/connect?${rawQuery}` : '#/connect'
    keepArrivalRoute(returnHash)
    if (auth.useRealAccount) {
      auth.useRealAccount()
      return
    }
    const done = await auth.signOut()
    if (!done) {
      setSwitching(false)
      setAsk(prev =>
        prev.status === 'ready'
          ? { ...prev, inlineError: 'Could not sign you out. Check your connection, then try again.' }
          : prev,
      )
    }
  }

  if (ask.status === 'failed') {
    return (
      <main className="sx-connect-canvas">
        <section className="sx-connect-card" role="alert" data-testid="connect-failed">
          <SyntaxHeroBadge failed />
          <div className="sx-connect-header">
            <h1 className="sx-connect-title">This AI Could Not Connect</h1>
            <p className="sx-connect-scope">{ask.say}</p>
          </div>
          <div className="sx-connect-actions">
            {ask.retry ? (
              <>
                <Key
                  tone="ink"
                  width="full"
                  onClick={() => setAttempt(n => n + 1)}
                  data-testid="connect-retry"
                >
                  Try Again
                </Key>
                <Key
                  tone="quiet"
                  width="full"
                  onClick={() => navigate('/')}
                  data-testid="connect-home"
                >
                  Go to Syntax
                </Key>
              </>
            ) : (
              <Key
                tone="ink"
                width="full"
                onClick={() => navigate('/')}
                data-testid="connect-home"
              >
                Go to Syntax
              </Key>
            )}
          </div>
        </section>
      </main>
    )
  }

  if (ask.status === 'reading') {
    return (
      <main className="sx-connect-canvas">
        <section className="sx-connect-card" aria-busy="true" data-testid="connect-waiting">
          <SyntaxHeroBadge />
          <div className="sx-connect-header">
            <h1 className="sx-connect-title">Checking Connection</h1>
            <p className="sx-connect-scope">Reading the request from your AI app.</p>
          </div>
          <div className="sx-connect-waiting-lines" aria-hidden="true">
            <div className="sx-connect-waiting-bar is-wide" />
            <div className="sx-connect-waiting-bar is-narrow" />
          </div>
        </section>
      </main>
    )
  }

  const isApproving = ask.phase === 'approving'
  const isDeclining = ask.phase === 'declining'
  const isConfirmed = ask.phase === 'confirmed'
  const isLeaving = ask.phase === 'leaving'
  const isBusy = ask.phase !== 'idle' || switching
  const displayName = account?.displayName.trim() || 'Your Syntax Account'
  const secondaryLine = account?.email || (account?.handle ? `@${account.handle}` : null)

  return (
    <main className="sx-connect-canvas">
      <section
        className="sx-connect-card"
        data-phase={ask.phase}
        data-leaving={isLeaving ? 'true' : undefined}
        data-testid="connect-ask"
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && isLeaving && ask.redirectTo) {
            finishRedirect(ask.redirectTo)
          }
        }}
      >
        <SyntaxHeroBadge />

        <div className="sx-connect-header">
          <h1 className="sx-connect-title">Connect {ask.app} to Syntax</h1>
          <p className="sx-connect-scope">
            {ask.app} will be able to create and edit courses in your Syntax account. Only you can publish a course.
          </p>
        </div>

        <div className="sx-connect-identity">
          {account && (
            <div
              className="sx-connect-account"
              data-confirmed={isConfirmed || isLeaving ? 'true' : undefined}
              data-testid="connect-account"
            >
              <span className="sx-connect-avatar" aria-hidden="true">
                {shown.kind === 'photo' ? (
                  <img src={shown.url} alt="" />
                ) : (
                  <InitialPicture name={displayName} />
                )}
              </span>
              <span className="sx-connect-person">
                <span className="sx-connect-name">{displayName}</span>
                {secondaryLine && <span className="sx-connect-email">{secondaryLine}</span>}
              </span>
              {isConfirmed || isLeaving ? (
                <span className="sx-connect-confirmed-mark" aria-hidden="true">
                  <Check size={14} strokeWidth={2.75} />
                </span>
              ) : canSwitch ? (
                <button
                  type="button"
                  className="sx-connect-switch"
                  disabled={isBusy}
                  onClick={() => void handleSwitchAccount()}
                  data-testid="connect-switch"
                >
                  {switching ? 'Switching...' : 'Switch'}
                </button>
              ) : null}
            </div>
          )}

          {ask.inlineError ? (
            <p className="sx-connect-inline-error" role="alert" data-testid="connect-inline-error">
              {ask.inlineError}
            </p>
          ) : (
            <p className="sx-connect-caption">You can disconnect {ask.app} anytime in Create.</p>
          )}
        </div>

        <div className="sx-connect-actions">
          <Key
            tone={isConfirmed || isLeaving ? 'right' : 'ink'}
            width="full"
            disabled={isBusy && !isConfirmed && !isLeaving}
            aria-busy={isApproving || undefined}
            onClick={() => void answer(true)}
            data-testid="connect-allow"
          >
            {isApproving ? (
              <>
                <span className="sx-connect-spinner" aria-hidden="true" />
                Connecting...
              </>
            ) : isConfirmed || isLeaving ? (
              <>
                <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                Connected
              </>
            ) : (
              'Continue'
            )}
          </Key>

          <Key
            tone="quiet"
            width="full"
            disabled={isBusy}
            aria-busy={isDeclining || undefined}
            onClick={() => void answer(false)}
            data-testid="connect-decline"
          >
            {isDeclining ? 'Cancelling...' : 'Cancel'}
          </Key>

          {redirectOrigin && (
            <p className="sx-connect-footnote" data-testid="connect-origin">
              Continuing will return you to {redirectOrigin}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
