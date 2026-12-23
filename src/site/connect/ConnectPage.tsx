// The approval screen an AI's sign-in opens (OAuth, server/src/oauth.ts sends the person to #/connect with
// the request in the address). Plan: plan/blueprints/connect-screen.md.
// Renders as a focused full-viewport card (site nav chrome hidden), showing the Syntax badge, app name,
// signed-in account row with Switch, stacked Continue/Cancel keys, and a choreographed confirmation and
// fade-out handoff back to the AI app.
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { useAccountState } from '../account/accountState'
import { useAuthActions } from '../core/auth/clerkAuth'
import { logInfo, logWarn } from '../core/log'
import { getChannel } from '../core/channel'
import { callServer } from '../core/server'
import { Key } from '../ui/key'
import { TheS } from '../shell/TheS'
import { PageWait } from '../ui/loading'
import { StateBlock } from '../ui/state'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { keepArrivalRoute } from '../welcome/returnPath'
import './connect.css'

type Ask =
  | { status: 'reading' }
  | { status: 'signed-out'; app: string | null }
  /** `admin`: it asks for the admin MCP, which works on all of Syntax. */
  | { status: 'ready'; app: string; admin: boolean }
  /** `retry`: trying again here could work (a dropped connection). Otherwise only the AI app can start again. */
  | { status: 'failed'; say: string; retry: boolean }

type ActionPhase = 'idle' | 'approving' | 'declining' | 'confirmed' | 'leaving' | 'leaving-cancel'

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

function formatRedirectDisplay(raw: string | null): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    const path = url.pathname && url.pathname !== '/' ? url.pathname : ''
    return `${url.origin}${path}`
  } catch {
    return raw
  }
}

/**
 * Beta's website uses Stable's course server, but an AI app may also be connecting to Beta's own. The address in the
 * link is only believed when it is that one, because the person's sign-in is sent to it.
 */
const BETA_SERVER = 'https://api-beta.syntax1.one'
const askingServer = (address: string | null) => (address === BETA_SERVER && getChannel() === 'beta' ? BETA_SERVER : undefined)

export function ConnectPage({
  onRedirect = url => window.location.assign(url),
}: {
  onRedirect?: (url: string) => void
} = {}) {
  const search = useSearch()
  const cleanSearch = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(cleanSearch)
  const clientId = params.get('client_id') ?? ''
  const problem = params.get('problem')
  const server = askingServer(params.get('server'))
  const redirectDisplay = formatRedirectDisplay(params.get('redirect_uri'))

  const [, navigate] = useLocation()
  const auth = useAuthActions()
  const reducedMotion = usePrefersReducedMotion()
  const { settled, account } = useAccountState()
  const accountId = settled ? (account?.uid ?? null) : undefined

  const [ask, setAsk] = useState<Ask>({ status: 'reading' })
  const [phase, setPhase] = useState<ActionPhase>('idle')
  const [inlineError, setInlineError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [switching, setSwitching] = useState(false)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const timersRef = useRef<number[]>([])
  const hasAccount = Boolean(account)

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }

  useEffect(() => clearTimers, [])

  useEffect(() => {
    let alive = true
    setInlineError(null)
    setPhase('idle')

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
    if (!hasAccount) {
      keepArrivalRoute(`/connect${cleanSearch ? `?${cleanSearch}` : ''}`)
      setAsk({ status: 'signed-out', app: null })
      return
    }

    setAsk({ status: 'reading' })
    const asked = new URLSearchParams({ client_id: clientId })
    // What it asks to do is in these two; the server says which it is.
    for (const field of ['scope', 'resource']) if (params.has(field)) asked.set(field, params.get(field)!)
    void callServer<{ name: string; admin?: boolean }>('GET', `/api/connect/app?${asked}`, undefined, { server }).then(reply => {
      if (!alive) return
      if (reply.ok) {
        setAsk({ status: 'ready', app: reply.value.name, admin: reply.value.admin === true })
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
  }, [clientId, accountId, hasAccount, problem, attempt, cleanSearch, server])

  useEffect(() => {
    if (ask.status === 'ready') {
      headingRef.current?.focus({ preventScroll: true })
    }
  }, [ask.status])

  const handoff = (redirect: string, allow: boolean) => {
    clearTimers()
    if (allow) {
      const beatMs = reducedMotion ? 200 : 320
      const fadeMs = reducedMotion ? 120 : 240
      setPhase('confirmed')
      timersRef.current.push(
        window.setTimeout(() => {
          setPhase('leaving')
          timersRef.current.push(
            window.setTimeout(() => {
              onRedirect(redirect)
            }, fadeMs),
          )
        }, beatMs),
      )
      return
    }
    const cancelFadeMs = reducedMotion ? 100 : 180
    setPhase('leaving-cancel')
    timersRef.current.push(
      window.setTimeout(() => {
        onRedirect(redirect)
      }, cancelFadeMs),
    )
  }

  const answer = async (allow: boolean) => {
    if (phase !== 'idle') return
    setInlineError(null)
    setPhase(allow ? 'approving' : 'declining')
    const body: Record<string, unknown> = {
      allow,
      // Which of the MCP's releases answers this AI: Beta's own people get Beta's.
      channel: getChannel() === 'beta' ? 'beta' : 'stable',
      ...(ask.status === 'ready' && ask.admin ? { shownAsAdmin: true } : {}),
    }
    for (const field of OAUTH_FIELDS) if (params.has(field)) body[field] = params.get(field)

    const reply = await callServer<{ redirect: string }>('POST', '/api/connect', body, { server })
    if (!reply.ok) {
      logWarn('connect', 'connect.answer_refused', 'The server did not take the answer to connect an AI.', {
        status: reply.status,
      })
      setPhase('idle')
      const appName = ask.status === 'ready' ? ask.app : 'your AI app'
      setInlineError(reply.say || `Couldn't connect right now. Try again or return to ${appName}.`)
      return
    }
    logInfo(
      'connect',
      allow ? 'connect.allowed' : 'connect.declined',
      allow ? 'Allowed an AI app to connect.' : 'Declined an AI app.',
    )
    handoff(reply.value.redirect, allow)
  }

  const handleSwitchAccount = async () => {
    if (phase !== 'idle' || switching) return
    setInlineError(null)
    setSwitching(true)
    keepArrivalRoute(`/connect${cleanSearch ? `?${cleanSearch}` : ''}`)
    try {
      await auth.signOut()
      navigate('/')
    } catch {
      logWarn('connect', 'connect.switch_failed', 'Could not sign out to switch accounts.')
      setInlineError("Couldn't sign out right now. Try again.")
    } finally {
      setSwitching(false)
    }
  }

  if (ask.status === 'failed') {
    const home = { label: 'Go to Syntax', onClick: () => navigate('/'), testId: 'connect-home' }
    return (
      <div className="sx-connect-canvas">
        <section className="sx-connect-card" aria-label="Connect to Syntax">
          <StateBlock
            art="failed"
            role="alert"
            title="This AI Could Not Connect"
            description={ask.say}
            primaryAction={ask.retry ? { label: 'Try Again', onClick: () => setAttempt(n => n + 1), testId: 'connect-retry' } : home}
            secondaryAction={ask.retry ? home : undefined}
            testId="connect-failed"
          />
        </section>
      </div>
    )
  }

  if (ask.status === 'signed-out') {
    return (
      <div className="sx-connect-canvas">
        <section className="sx-connect-card" aria-label="Sign in to connect" data-testid="connect-signed-out">
          <div className="sx-connect-head">
            <div className="sx-connect-badge" data-boot-lands>
              <TheS />
            </div>
            <div className="sx-connect-copy">
              <h1 className="sx-connect-title">Sign In to Connect</h1>
              <p className="sx-connect-scope">
                Sign in to your Syntax account first. You will come right back here to finish connecting.
              </p>
            </div>
          </div>
          <div className="sx-connect-actions-block">
            <div className="sx-connect-actions">
              <Key
                tone="ink"
                width="full"
                data-testid="connect-sign-in"
                onClick={() => {
                  keepArrivalRoute(`/connect${cleanSearch ? `?${cleanSearch}` : ''}`)
                  navigate('/')
                }}
              >
                Sign In
              </Key>
              <Key tone="quiet" width="full" data-testid="connect-home" onClick={() => navigate('/')}>
                Go to Syntax
              </Key>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (ask.status !== 'ready') {
    return (
      <div className="sx-connect-canvas">
        <section className="sx-connect-card" aria-label="Reading connection request" data-testid="connect-waiting">
          <PageWait className="sx-connect-wait" label="Reading the Request" onTryAgain={() => setAttempt(n => n + 1)} />
        </section>
      </div>
    )
  }

  const appName = ask.app
  const busy = phase !== 'idle'
  const confirmed = phase === 'confirmed' || phase === 'leaving'
  const displayName = account?.displayName || 'Your Account'
  const secondaryIdentity = account?.email || (account?.handle ? `@${account.handle}` : null)
  const initial = displayName.trim().charAt(0).toUpperCase() || 'S'

  return (
    <div className="sx-connect-canvas">
      <section
        className="sx-connect-card"
        aria-labelledby="connect-heading"
        data-testid="connect-ask"
        data-phase={phase}
      >
        <div className="sx-connect-head">
          <div className="sx-connect-badge" data-boot-lands>
            <TheS />
          </div>
          <div className="sx-connect-copy">
            <h1 id="connect-heading" ref={headingRef} tabIndex={-1} className="sx-connect-title">
              {ask.admin ? `Let ${appName} Run Syntax` : `Connect ${appName} to Syntax`}
            </h1>
            <p className="sx-connect-scope">
              {ask.admin ? (
                <>
                  <strong>{appName}</strong> will act as an admin on everyone's courses and accounts. Long bans, official checks and deletions still wait for you.
                </>
              ) : (
                <>
                  <strong>{appName}</strong> will be able to create and edit courses in your Syntax account. Only you can publish a course.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="sx-connect-account-block">
          <div
            className="sx-connect-account-row"
            data-testid="connect-account-row"
            data-confirmed={confirmed || undefined}
          >
            {account?.avatarUrl ? (
              <img className="sx-connect-avatar" src={account.avatarUrl} alt="" />
            ) : (
              <span className="sx-connect-monogram" aria-hidden="true">
                {initial}
              </span>
            )}
            <div className="sx-connect-account-info">
              <span className="sx-connect-account-name" data-testid="connect-account-name">
                {displayName}
              </span>
              {secondaryIdentity && (
                <span className="sx-connect-account-sub" data-testid="connect-account-email">
                  {secondaryIdentity}
                </span>
              )}
            </div>
            {confirmed ? (
              <span className="sx-connect-confirmed-mark" aria-label="Account confirmed" data-testid="connect-account-confirmed">
                <Check size={14} strokeWidth={2.8} aria-hidden="true" />
              </span>
            ) : (
              <button
                type="button"
                className="sx-connect-switch"
                disabled={busy || switching}
                data-testid="connect-switch"
                onClick={() => void handleSwitchAccount()}
              >
                {switching ? 'Switching...' : 'Switch'}
              </button>
            )}
          </div>

          {inlineError ? (
            <p className="sx-connect-error" role="alert" data-testid="connect-inline-error">
              {inlineError}
            </p>
          ) : (
            <p className="sx-connect-caption" data-testid="connect-caption">
              {ask.admin ? 'Everything it does is kept in the record, where you can undo it.' : `You can disconnect ${appName} anytime in Create.`}
            </p>
          )}
        </div>

        <div className="sx-connect-actions-block">
          <div className="sx-connect-actions">
            <Key
              tone={confirmed ? 'right' : 'ink'}
              width="full"
              disabled={phase === 'declining' || phase === 'leaving' || phase === 'leaving-cancel'}
              aria-busy={phase === 'approving' || undefined}
              data-testid="connect-allow"
              onClick={() => void answer(true)}
            >
              {phase === 'approving' ? (
                'Connecting'
              ) : confirmed ? (
                <>
                  <Check size={18} strokeWidth={2.6} aria-hidden="true" />
                  Connected
                </>
              ) : (
                ask.admin ? 'Allow as Admin' : 'Continue'
              )}
            </Key>

            <Key
              tone="quiet"
              width="full"
              disabled={phase === 'approving' || confirmed || phase === 'leaving-cancel'}
              aria-busy={phase === 'declining' || undefined}
              data-testid="connect-decline"
              onClick={() => void answer(false)}
            >
              {phase === 'declining' ? (
                'Cancelling'
              ) : (
                'Cancel'
              )}
            </Key>
          </div>

          {redirectDisplay && (
            <p className="sx-connect-redirect" data-testid="connect-redirect-note">
              Continuing will return you to
              <br />
              <span className="sx-connect-redirect-uri">{redirectDisplay}</span>
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
