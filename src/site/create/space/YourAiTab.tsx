// Your AI tab inside Syntax Create (centred column): connected AIs, Show Address, Disconnect, and recent jobs with Undo.
import { useState } from 'react'
import { Check, Copy, ExternalLink, Link2, Plus, Undo2 } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import { disconnectAi, undoJob } from '../../ai/aiStore'
import { whenInWords, whenWords } from '../../ai/names'
import { openPlace } from '../../ai/openPlace'
import type { AiConnection, AiJob } from '../../ai/types'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { notify } from '../../notice/notify'
import { Button } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Island, IslandHeader } from '../../ui/island'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { Row, RowList } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { aiChoice } from '../ai'
import { CONNECT_ROUTES, connectLink } from '../connect/routes'
import type { AiName } from '../contract'
import { readDevCreatePreset } from './createClient'
import { aiHrefForName, aiKeyForName, formatSince } from './spaceHelpers'

export function YourAiTab({
  connections,
  jobs,
  isConnecting,
  isOffline,
  isSignedOut,
  onConnect,
  onOpenCourse,
  onNavigate,
  onRetry,
  onSignIn,
}: {
  connections: AiConnection[]
  jobs: AiJob[]
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  onConnect: () => void
  onOpenCourse: (id: string) => void
  onNavigate: (path: string) => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [leaving, setLeaving] = useState<AiConnection | null>(null)
  const [undoing, setUndoing] = useState<AiJob | null>(null)
  const [showAddress, setShowAddress] = useState(false)
  const [copiedAddr, setCopiedAddr] = useState(false)

  const link = connectLink() ?? `${window.location.origin}/mcp`
  const connectedIds = new Set(connections.map(item => aiKeyForName(item.name)).filter(Boolean))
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

  async function confirmUndoJob(job: AiJob) {
    setUndoing(null)
    const answer = await undoJob(job)
    if (!answer.ok) {
      notify(answer.say, { tone: 'error', source: 'ai' })
      return
    }
    if (answer.value.kept.length) {
      notify(answer.value.kept[0]!, { tone: 'error', source: 'ai' })
      return
    }
    notify(`Undid ${job.aiName}'s work.`, { tone: 'success', source: 'ai' })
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

  const historyHeading =
    connections.length === 1
      ? `What ${connections[0]!.name} Did`
      : 'What Your AIs Did'

  return (
    <div className="sx-space-narrow" data-testid="space-your-ai">
      <div className="sx-space-intro">
        <h1 className="sx-space-title">Your AI</h1>
        <p className="sx-space-lead">The AIs that can make courses for you, and what they did.</p>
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
              const working = jobs.some(job => job.state === 'working' && job.aiName === connection.name)
              return (
                <Row
                  key={connection.id}
                  testId={`space-ai-${connection.id}`}
                  icon={<AiMark name={connection.name} size={38} live={working} />}
                  title={connection.name}
                  meta={`Connected ${formatSince(connection.allowedAt)}${connection.lastUsedAt ? ` · Used ${whenInWords(connection.lastUsedAt)}` : ' · Not used yet'}`}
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

      <Island as="section" className="sx-space-island sx-space-history-section" aria-labelledby="space-history-heading" data-testid="space-job-list">
        <IslandHeader title={historyHeading} titleId="space-history-heading" />
        {jobs.length === 0 ? (
          <p className="sx-space-empty-line sx-space-empty-left">Nothing yet. Ask your AI for a course and each change appears here.</p>
        ) : (
          <RowList>
            {jobs.map(job => {
              const firstStep = job.steps[0]
              const title = job.undone
                ? `Undid ${firstStep?.words ?? `work on ${job.aiName}`}`
                : firstStep?.words ?? `${job.aiName} worked on a course`
              const when =
                job.state === 'working'
                  ? 'Working now'
                  : job.state === 'stopped'
                    ? `Stopped partway · ${whenWords(job.lastAt)}`
                    : whenWords(job.lastAt)
              return (
                <Row
                  key={job.id}
                  title={title}
                  meta={`${connections.length > 1 ? `${job.aiName} · ` : ''}${when}`}
                  onPress={
                    firstStep
                      ? () => {
                          if (readDevCreatePreset()) {
                            onOpenCourse(firstStep.place.courseId)
                          } else {
                            void openPlace(firstStep.place, onNavigate)
                          }
                        }
                      : undefined
                  }
                  end={
                    job.canUndo && !job.undone ? (
                      <Key
                        tone="quiet"
                        size="small"
                        width="words"
                        onClick={event => {
                          event.stopPropagation()
                          setUndoing(job)
                        }}
                        data-testid={`space-undo-job-${job.id}`}
                      >
                        <Undo2 size={14} strokeWidth={2} aria-hidden="true" />
                        Undo
                      </Key>
                    ) : undefined
                  }
                />
              )
            })}
          </RowList>
        )}
      </Island>

      {connections[0] && aiKeyForName(connections[0].name) && (
        <p className="sx-connect-rules">{CONNECT_ROUTES[aiKeyForName(connections[0].name)!].ask}</p>
      )}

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

      <ConfirmDialog
        open={undoing !== null}
        title={undoing ? `Undo ${undoing.aiName}'s Work?` : ''}
        body={
          undoing
            ? undoing.steps.some(step => step.madeCourse)
              ? `${undoing.aiName} made ${undoing.steps[0]?.place.courseName ?? 'this course'} in this job, so undoing removes the course.`
              : `Every change ${undoing.aiName} made in this job will be taken back. Your own changes stay.`
            : ''
        }
        confirmLabel="Undo Job"
        confirmTone="danger"
        onConfirm={() => undoing && void confirmUndoJob(undoing)}
        onCancel={() => setUndoing(null)}
        testId="space-undo-job-confirm"
      />
    </div>
  )
}
