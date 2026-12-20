import { useState } from 'react'
import { useLocation } from 'wouter'
import { connectLink } from '../create/connect/routes'
import { closeCreate } from '../create/createSheetState'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { Button } from '../ui/action'
import { ConfirmDialog } from '../ui/dialog'
import { Row, RowList, Section } from '../ui/page'
import { LoadingBlock } from '../ui/loading'
import { StateBlock } from '../ui/state'
import { disconnectAi, refreshConnections, useAi, type Connections } from './aiStore'
import { AiMark } from './AiMark'
import { whenWords } from './names'
import type { AiConnection } from './types'

/**
 * Create's Connected AI place: the AIs that can work in your courses, and the way to connect one more. The Create
 * pop-up shows it as its own page, and the Create page shows it under How to Connect Your AI.
 */
export function ConnectionsSection({ onConnect }: {
  /** Shows how to connect an AI. Left out where those steps are already on screen, as on the Create page. */
  onConnect?: () => void
}) {
  const { connections } = useAi()
  const link = connectLink()
  const ready = connections.status === 'ready'
  const connected = ready && connections.list.length > 0
  return (
    <div className="sx-ai-connections">
      <Section title="Connected Now" testId="ai-connections">
        <Connected connections={connections} onConnect={onConnect} />
      </Section>
      {((connected && onConnect) || (ready && link)) && (
        <Section title={connected && onConnect ? 'Connect Another' : 'Any Other Way'}>
          <RowList>
            {connected && onConnect && <ConnectRow canConnect={link !== null} onConnect={onConnect} />}
            {link && <AddressRow link={link} />}
          </RowList>
        </Section>
      )}
    </div>
  )
}

function Connected({ connections, onConnect }: { connections: Connections; onConnect?: () => void }) {
  const [, navigate] = useLocation()
  const link = connectLink()
  if (connections.status === 'loading') return <LoadingBlock height={120} label="Finding your AI" />
  if (connections.status === 'ready') {
    if (connections.list.length) return <ConnectionList list={connections.list} />
    return (
      <StateBlock
        title="No AI Connected Yet"
        description={link ? 'Connect ChatGPT, Gemini or Claude, then ask it to make a course for you.' : NOT_YET}
        primaryAction={connectAction(link !== null, onConnect)}
      />
    )
  }
  if (connections.why === 'signed-out') {
    return (
      <StateBlock
        compact
        title="Sign In to Connect an AI"
        description="Your AI works in your own courses, so it needs to know they are yours."
        primaryAction={{
          label: 'Sign In',
          onClick: () => {
            closeCreate()
            navigate('/profile')
          },
        }}
      />
    )
  }
  if (connections.why === 'not-set-up') {
    return <StateBlock compact title="Not Ready Yet" description={NOT_YET} primaryAction={connectAction(false, onConnect)} />
  }
  return (
    <StateBlock
      art={connections.why === 'offline' ? 'offline' : 'failed'}
      role="alert"
      title={connections.why === 'offline' ? "You're Offline" : 'Your AI Could Not Be Loaded'}
      description={connections.why === 'offline' ? 'Reconnect to see and change your connected AI.' : connections.say}
      primaryAction={{ label: 'Try Again', onClick: () => void refreshConnections() }}
    />
  )
}

const NOT_YET = 'Connecting ChatGPT, Gemini or Claude is not switched on yet. You can look at how it will work.'

function connectAction(canConnect: boolean, onConnect?: () => void) {
  if (!onConnect) return undefined
  return { label: canConnect ? 'Connect an AI' : 'See How It Works', onClick: onConnect, testId: 'ai-connect' } as const
}

function ConnectionList({ list }: { list: readonly AiConnection[] }) {
  const [leaving, setLeaving] = useState<AiConnection | null>(null)

  async function disconnect(connection: AiConnection) {
    setLeaving(null)
    const answer = await disconnectAi(connection.id)
    if (!answer.ok) return void notify(answer.say, { tone: 'error', source: 'ai' })
    logInfo('ai', 'ai.disconnected', `Disconnected ${connection.name}.`, { id: connection.id })
    notify(`${connection.name} is disconnected.`, { tone: 'success', source: 'ai' })
  }

  return (
    <>
      <RowList>
        {list.map(connection => (
          <Row
            key={connection.id}
            testId={`ai-connection-${connection.id}`}
            icon={<AiMark name={connection.name} />}
            title={connection.name}
            meta={`Can make and change your courses. ${connection.lastUsedAt ? `Used ${whenWords(connection.lastUsedAt).toLowerCase()}` : 'Not used yet'}`}
            end={
              <Button size="compact" aria-label={`Disconnect ${connection.name}`} onClick={() => setLeaving(connection)}>
                Disconnect
              </Button>
            }
          />
        ))}
      </RowList>
      <ConfirmDialog
        open={leaving !== null}
        title={leaving ? `Disconnect ${leaving.name}?` : ''}
        body={leaving ? `${leaving.name} can no longer open or change your courses. Everything it made stays.` : ''}
        confirmLabel="Disconnect"
        confirmTone="danger"
        onConfirm={() => leaving && void disconnect(leaving)}
        onCancel={() => setLeaving(null)}
        testId="ai-disconnect"
      />
    </>
  )
}

function ConnectRow({ canConnect, onConnect }: { canConnect: boolean; onConnect: () => void }) {
  return (
    <Row
      title="ChatGPT, Gemini or Claude"
      meta={canConnect ? 'Four short steps, once' : 'Not switched on yet. You can read the steps.'}
      onPress={onConnect}
      testId="ai-connect"
    />
  )
}

/** For an AI that is not in the list: the MCP address stays hidden until the person asks to see it. */
function AddressRow({ link }: { link: string }) {
  const [shown, setShown] = useState(false)
  return (
    <Row
      title="Any Other AI"
      meta={shown ? link : 'Hidden until you ask to see it'}
      end={
        shown ? (
          <div style={{ display: 'flex', gap: 6 }}>
            <Button
              size="compact"
              aria-label="Copy Syntax's address"
              onClick={() =>
                void copyText(link, 'ai').then(result => {
                  if (result === 'copied') return notify("Syntax's address is copied.", { tone: 'success', source: 'ai' })
                  logWarn('ai', 'ai.copy_refused', "The browser did not copy Syntax's address.", {})
                  return notify('The browser did not copy it. Select the address and copy it yourself.', { tone: 'error', source: 'ai' })
                })
              }
            >
              Copy
            </Button>
            <Button size="compact" variant="quiet" onClick={() => setShown(false)}>
              Hide
            </Button>
          </div>
        ) : (
          <Button size="compact" variant="quiet" data-testid="ai-show-address" onClick={() => setShown(true)}>
            Show Address
          </Button>
        )
      }
    />
  )
}
