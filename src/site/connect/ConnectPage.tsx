// The approval screen an AI's sign-in opens (OAuth, server/src/oauth.ts sends the person to #/connect with
// the request in the address). The person is already signed in here: signed out, the sign-in screen comes
// first and returns to this address. Allow or Don't Allow goes to the server, which answers with where the
// AI app is waiting; the browser goes there. Nothing is decided on this screen without the server.
import { useEffect, useState } from 'react'
import { useSearch } from 'wouter'
import { useAccountState } from '../account/accountState'
import { callServer } from '../core/server'
import { logInfo, logWarn } from '../core/log'
import { StateBlock } from '../ui/state'

type Ask = { status: 'reading' } | { status: 'ready'; app: string } | { status: 'sending' } | { status: 'failed'; say: string }

const OAUTH_FIELDS = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource']

export function ConnectPage() {
  const search = useSearch()
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const clientId = params.get('client_id') ?? ''
  const [ask, setAsk] = useState<Ask>({ status: 'reading' })
  // Right after signing up, the session is still being made: ask only once the account is settled
  // and signed in, and again if it changes (a question sent mid-sign-in is refused as signed out).
  const { settled, account } = useAccountState()
  const accountId = settled ? (account?.uid ?? null) : undefined

  useEffect(() => {
    let alive = true
    if (accountId === undefined) return
    if (!clientId) {
      logWarn('connect', 'connect.no_request', 'The connect screen opened without an AI app asking.')
      setAsk({ status: 'failed', say: 'No AI app is asking to connect. Start again from your AI app.' })
      return
    }
    void callServer<{ name: string }>('GET', `/api/connect/app?client_id=${encodeURIComponent(clientId)}`).then(reply => {
      if (!alive) return
      if (reply.ok) setAsk({ status: 'ready', app: reply.value.name })
      else {
        logWarn('connect', 'connect.app_unknown', 'The AI app asking to connect could not be read.', { why: reply.why, status: reply.status })
        setAsk({ status: 'failed', say: reply.say })
      }
    })
    return () => {
      alive = false
    }
  }, [clientId, accountId])

  const answer = async (allow: boolean) => {
    setAsk({ status: 'sending' })
    const body: Record<string, unknown> = { allow }
    for (const field of OAUTH_FIELDS) if (params.has(field)) body[field] = params.get(field)
    const reply = await callServer<{ redirect: string }>('POST', '/api/connect', body)
    if (!reply.ok) {
      logWarn('connect', 'connect.answer_refused', 'The server did not take the answer to connect an AI.', { status: reply.status })
      setAsk({ status: 'failed', say: reply.say })
      return
    }
    logInfo('connect', allow ? 'connect.allowed' : 'connect.declined', allow ? 'Allowed an AI app to connect.' : 'Declined an AI app.')
    window.location.assign(reply.value.redirect)
  }

  if (ask.status === 'failed') {
    return <StateBlock art="failed" role="alert" title="This AI Could Not Connect" description={ask.say} testId="connect-failed" />
  }
  if (ask.status !== 'ready') {
    return <StateBlock title={ask.status === 'sending' ? 'Going Back to Your AI' : 'Reading the Request'} testId="connect-waiting" />
  }
  return (
    <StateBlock
      title={`Connect ${ask.app} to Syntax`}
      description={`${ask.app} will be able to make courses in your account and change the ones you let it. Only you can publish a course. You can disconnect it at any time in Create.`}
      primaryAction={{ label: 'Allow', onClick: () => void answer(true), testId: 'connect-allow' }}
      secondaryAction={{ label: "Don't Allow", onClick: () => void answer(false), testId: 'connect-decline' }}
      testId="connect-ask"
    />
  )
}
