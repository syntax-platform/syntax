// The approval screen an AI's sign-in opens (OAuth, server/src/oauth.ts sends the person to #/connect with
// the request in the address). The person is already signed in here: signed out, the sign-in screen comes
// first and returns to this address. Allow or Don't Allow goes to the server, which answers with where the
// AI app is waiting; the browser goes there. Nothing is decided on this screen without the server.
import { useEffect, useState } from 'react'
import { useLocation, useSearch } from 'wouter'
import { useAccountState } from '../account/accountState'
import { callServer } from '../core/server'
import { logInfo, logWarn } from '../core/log'
import { StateBlock } from '../ui/state'

type Ask =
  | { status: 'reading' }
  | { status: 'ready'; app: string }
  | { status: 'sending' }
  /** `retry`: trying again here could work (a dropped connection). Otherwise only the AI app can start again. */
  | { status: 'failed'; say: string; retry: boolean }

/** What the server found wrong with the AI app's request, in the person's words (server/src/oauth.ts). */
const PROBLEMS: Record<string, string> = {
  invalid_client: "Syntax doesn't know this AI app, or its sign-in has expired. Go back to your AI app and add Syntax again.",
}
const OTHER_PROBLEM = "Your AI app asked to connect in a way Syntax can't use. Go back to it and connect again. If this keeps happening, the app may not work with Syntax yet."

const OAUTH_FIELDS = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource']

export function ConnectPage() {
  const search = useSearch()
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const clientId = params.get('client_id') ?? ''
  const problem = params.get('problem')
  const [, navigate] = useLocation()
  const [ask, setAsk] = useState<Ask>({ status: 'reading' })
  const [attempt, setAttempt] = useState(0)
  // Right after signing up, the session is still being made: ask only once the account is settled
  // and signed in, and again if it changes (a question sent mid-sign-in is refused as signed out).
  const { settled, account } = useAccountState()
  const accountId = settled ? (account?.uid ?? null) : undefined

  useEffect(() => {
    let alive = true
    if (problem) {
      logWarn('connect', 'connect.request_refused', 'The server refused the AI app\'s request to connect.', { problem })
      setAsk({ status: 'failed', say: PROBLEMS[problem] ?? OTHER_PROBLEM, retry: false })
      return
    }
    if (accountId === undefined) return
    if (!clientId) {
      logWarn('connect', 'connect.no_request', 'The connect screen opened without an AI app asking.')
      setAsk({ status: 'failed', say: 'No AI app is asking to connect. Start again from your AI app.', retry: false })
      return
    }
    void callServer<{ name: string }>('GET', `/api/connect/app?client_id=${encodeURIComponent(clientId)}`).then(reply => {
      if (!alive) return
      if (reply.ok) setAsk({ status: 'ready', app: reply.value.name })
      else {
        logWarn('connect', 'connect.app_unknown', 'The AI app asking to connect could not be read.', { why: reply.why, status: reply.status })
        setAsk({ status: 'failed', say: reply.status === 404 ? PROBLEMS.invalid_client! : reply.say, retry: reply.status !== 404 })
      }
    })
    return () => {
      alive = false
    }
  }, [clientId, accountId, problem, attempt])

  const answer = async (allow: boolean) => {
    setAsk({ status: 'sending' })
    const body: Record<string, unknown> = { allow }
    for (const field of OAUTH_FIELDS) if (params.has(field)) body[field] = params.get(field)
    const reply = await callServer<{ redirect: string }>('POST', '/api/connect', body)
    if (!reply.ok) {
      logWarn('connect', 'connect.answer_refused', 'The server did not take the answer to connect an AI.', { status: reply.status })
      setAsk({ status: 'failed', say: reply.say, retry: reply.status === 0 || reply.status >= 500 || reply.why === 'signed-out' })
      return
    }
    logInfo('connect', allow ? 'connect.allowed' : 'connect.declined', allow ? 'Allowed an AI app to connect.' : 'Declined an AI app.')
    window.location.assign(reply.value.redirect)
  }

  if (ask.status === 'failed') {
    const home = { label: 'Go to Syntax', onClick: () => navigate('/'), testId: 'connect-home' }
    return (
      <StateBlock
        art="failed"
        role="alert"
        title="This AI Could Not Connect"
        description={ask.say}
        primaryAction={ask.retry ? { label: 'Try Again', onClick: () => setAttempt(n => n + 1), testId: 'connect-retry' } : home}
        secondaryAction={ask.retry ? home : undefined}
        testId="connect-failed"
      />
    )
  }
  if (ask.status !== 'ready') {
    return <StateBlock title={ask.status === 'sending' ? 'Going Back to Your AI' : 'Reading the Request'} testId="connect-waiting" />
  }
  return (
    <StateBlock
      title={`Connect ${ask.app} to Syntax`}
      description={`${ask.app} will be able to make courses in your account and change the ones you let it. It publishes a course only when you allow it. You can disconnect it at any time in Create.`}
      primaryAction={{ label: 'Allow', onClick: () => void answer(true), testId: 'connect-allow' }}
      secondaryAction={{ label: "Don't Allow", onClick: () => void answer(false), testId: 'connect-decline' }}
      testId="connect-ask"
    />
  )
}
