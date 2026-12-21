// Your AI tab inside Syntax Create (centred column): connected AIs, Show Address and Disconnect. Undoing an AI's work
// is not here: it belongs on the course it changed (owner, 2026-12-21).
import { useState } from 'react'
import { Check, Copy, ExternalLink, Link2, Plus } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import { disconnectAi } from '../../ai/aiStore'
import { whenInWords } from '../../ai/names'
import type { AiConnection, RemovedConnection } from '../../ai/types'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { notify } from '../../notice/notify'
import { Button } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Island } from '../../ui/island'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { Row, RowList } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { aiChoice } from '../ai'
import { mcpAddress } from '../connect/routes'
import type { AiName } from '../contract'
import { aiHrefForName, aiKeyForName, formatSince } from './spaceHelpers'

export function YourAiTab({
  connections,
  removed,
  isConnecting,
  isOffline,
  isSignedOut,
  onConnect,
  onRetry,
  onSignIn,
}: {
  connections: AiConnection[]
  /** Connections Syntax removed after they stopped working. Not shown once that AI is connected again. */
  removed: RemovedConnection[]
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  onConnect: () => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [leaving, setLeaving] = useState<AiConnection | null>(null)
  const [showAddress, setShowAddress] = useState(false)
  const [copiedAddr, setCopiedAddr] = useState(false)

  const link = mcpAddress()
  const connectedIds = new Set(connections.map(item => aiKeyForName(item.name)).filter(Boolean))
  const connectedNames = new Set(connections.map(item => item.name))
  const removedNotes = removed.filter(item => !connectedNames.has(item.name))
  const otherAis = (['claude', 'chatgpt', 'gemini'] as AiName[])
    .filter(id => !connectedIds.has(id))
    .map(id => aiChoice(id).label)

  async function confirmDisconnect(connection: AiConnection) {
    setLeaving(null)
    const answer = await disconnectAi(connection.id)
    if (!answer.ok) {
      notify(answer.say, { tone: 'error', source: 'ai' })
      return
    }
    logInfo('ai', 'ai.disconnected', `Disconnected ${connection.name}.`, { id: connection.id })
    notify(`${connection.name} is disconnected. Everything it made stays.`, { tone: 'success', source: 'ai' })
  }

  async function dismissRemoved(item: RemovedConnection) {
    const answer = await disconnectAi(item.id)
    if (!answer.ok) notify(answer.say, { tone: 'error', source: 'ai' })
  }

  async function copyAddress() {
    const result = await copyText(link, 'ai')
    if (result === 'copied') {
      setCopiedAddr(true)
      notify("Syntax's address is copied.", { tone: 'success', source: 'ai' })
      window.setTimeout(() => setCopiedAddr(false), 2000)
    } else {
      logWarn('ai', 'ai.copy_refused', "The browser did not copy Syntax's address.", {})
      notify('The browser did not copy it. Select the address and copy it yourself.', { tone: 'error', source: 'ai' })
    }
  }

  if (isSignedOut) {
    return (
      <div className="sx-space-narrow">
        <StateBlock
          title="Sign In to Connect an AI"
          description="Your AI works inside your own Syntax account."
          primaryAction={{ label: 'Sign In', onClick: onSignIn }}
        />
      </div>
    )
  }

  if (isOffline) {
    return (
      <div className="sx-space-narrow">
        <StateBlock
          art="offline"
          role="alert"
          title="You're Offline"
          description="Reconnect to see and change your connected AI."
          primaryAction={{ label: 'Try Again', onClick: onRetry }}
        />
      </div>
    )
  }

  return (
    <div className="sx-space-narrow" data-testid="space-your-ai">
      <div className="sx-space-intro">
        <h1 className="sx-space-title">Your AI</h1>
      </div>

      <Island as="section" className="sx-space-island" aria-label="Connected AIs">
        {isConnecting ? (
          <LoadingBlock height={120} label="Finding your connected AI" />
        ) : connections.length === 0 ? (
          <StateBlock
            compact
            title="No AI Connected"
            description="Connect Claude, ChatGPT, or Gemini to make and edit courses. Everything already made stays in Your Courses."
            primaryAction={{ label: 'Connect an AI', onClick: onConnect }}
          />
        ) : (
          <RowList data-testid="space-ai-list">
            {connections.map(connection => {
              return (
                <Row
                  key={connection.id}
                  testId={`space-ai-${connection.id}`}
                  icon={<AiMark name={connection.name} size={38} />}
                  title={connection.name}
                  meta={`${connection.connected ? 'Connected now' : `Added ${formatSince(connection.allowedAt)}`}${connection.lastUsedAt ? ` · Used ${whenInWords(connection.lastUsedAt)}` : ' · Not used yet'}`}
                  end={
                    <span className="sx-space-device-actions">
                      <Key
                        tone="quiet"
                        size="small"
                        width="words"
                        href={aiHrefForName(connection.name)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open {connection.name}
                        <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                      </Key>
                      <Key
                        tone="danger"
                        size="small"
                        width="words"
                        onClick={() => setLeaving(connection)}
                        data-testid={`space-disconnect-${connection.id}`}
                      >
                        Disconnect
                      </Key>
                    </span>
                  }
                />
              )
            })}
          </RowList>
        )}

        {removedNotes.length > 0 && (
          <RowList data-testid="space-ai-removed">
            {removedNotes.map(item => (
              <Row
                key={item.id}
                testId={`space-ai-removed-${item.id}`}
                icon={<AiMark name={item.name} size={38} />}
                title={`${item.name} Was Removed`}
                meta="It had stopped working, so Syntax removed it. Connect it again in one step."
                end={
                  <span className="sx-space-device-actions">
                    <Key tone="quiet" size="small" width="words" onClick={() => void dismissRemoved(item)}>
                      Dismiss
                    </Key>
                    <Key size="small" width="words" onClick={onConnect}>
                      Connect Again
                    </Key>
                  </span>
                }
              />
            ))}
          </RowList>
        )}

        <div className="sx-space-island-divider" />

        <RowList>
          <Row
            testId="space-connect-another"
            icon={
              <span className="sx-space-plus-icon" aria-hidden="true">
                <Plus size={18} strokeWidth={2} />
              </span>
            }
            title="Connect Another AI"
            meta={otherAis.length > 0 ? otherAis.join(' or ') : 'ChatGPT, Gemini, or Claude'}
            onPress={onConnect}
          />
        </RowList>
      </Island>

      <div className="sx-space-address-row">
        {!showAddress ? (
          <Button
            size="compact"
            variant="quiet"
            onClick={() => setShowAddress(true)}
            data-testid="space-show-address"
          >
            <Link2 size={14} strokeWidth={2} aria-hidden="true" />
            Show Address
          </Button>
        ) : (
          <div className="sx-space-address-box" data-testid="space-address-revealed">
            <code className="sx-space-address-url">{link}</code>
            <span className="sx-space-address-actions">
              <Button size="compact" variant="outline" onClick={() => void copyAddress()} data-testid="space-copy-address">
                {copiedAddr ? <Check size={14} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={14} strokeWidth={2} aria-hidden="true" />}
                {copiedAddr ? 'Copied' : 'Copy'}
              </Button>
              <Button size="compact" variant="quiet" onClick={() => setShowAddress(false)}>
                Hide
              </Button>
            </span>
          </div>
        )}
      </div>


      <ConfirmDialog
        open={leaving !== null}
        title={leaving ? `Disconnect ${leaving.name}?` : ''}
        body={leaving ? `${leaving.name} can no longer open or change your courses. Everything it made stays.` : ''}
        confirmLabel="Disconnect"
        confirmTone="danger"
        onConfirm={() => leaving && void confirmDisconnect(leaving)}
        onCancel={() => setLeaving(null)}
        testId="space-disconnect-confirm"
      />

    </div>
  )
}
