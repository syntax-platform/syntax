// Create before anything is made: what it is for, then how to connect an AI.
import { useRef, type ReactNode } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { refreshConnections, useAi } from '../ai/aiStore'
import { logInfo } from '../core/log'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { StepSwap } from '../ui/motion/StepSwap'
import { ConnectPanel, CONNECT_TITLE } from './connect/ConnectPanel'
import { CreateMoreButton } from './CreateMoreButton'
import { connectPath, type ConnectAi } from './createPlace'
import './firstTime.css'

export const MAKE_TITLE = 'Make Your Own Course'
export const MAKE_LINE = 'Make a course in minutes, right here in Syntax.'

export function FirstTime({ connecting, ai, onNavigate, children }: {
  connecting: boolean
  ai: ConnectAi | null
  onNavigate: (path: string) => void
  /** What stands under the first page: courses made here before an AI could. */
  children?: ReactNode
}) {
  // Returning from Connect keeps the card finished instead of blanking and replaying its intro.
  const sawConnectRef = useRef(connecting)
  if (connecting) sawConnectRef.current = true
  const pictureSettled = !connecting && sawConnectRef.current

  return (
    <StepSwap stepKey={connecting ? 'connect' : 'make'} direction={connecting ? 1 : -1}>
      {connecting ? (
        <div className="sx-make" data-testid="create-connect">
          <header className="sx-make-head">
            <h1 className="sx-make-title">{CONNECT_TITLE}</h1>
            <CreateMoreButton />
          </header>
          <ConnectPanel ai={ai} back notice={<Trouble />} onNavigate={onNavigate} />
        </div>
      ) : (
        <>
          <div className="sx-make" data-testid="create-first-time">
            <header className="sx-make-head">
              <h1 className="sx-make-title">{MAKE_TITLE}</h1>
            </header>
            <MakingPicture settled={pictureSettled} />
            <p className="sx-make-line">{MAKE_LINE}</p>
            <Key
              width="full"
              data-testid="create-next"
              onClick={() => {
                logInfo('create', 'create.next', 'Moved to How to Connect Your AI.')
                onNavigate(connectPath())
              }}
            >
              Next
              <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </Key>
          </div>
          {children}
        </>
      )}
    </StepSwap>
  )
}

function Trouble() {
  const { connections } = useAi()
  if (connections.status !== 'problem' || connections.why === 'signed-out') return null
  return (
    <p className="sx-create-trouble" role="status" data-testid="create-trouble">
      <span>{connections.why === 'offline' ? "You're offline. Your AI can be connected once you're back." : 'Syntax cannot see your AI just now.'}</span>
      <Button size="compact" variant="outline" onClick={() => void refreshConnections()}>Try Again</Button>
    </p>
  )
}

/**
 * A lesson being made. It plays forward once and rests on the finished lesson: three lines are written in, each gets a
 * check, then Publish is pressed in and stays in. Write, Check and Publish light up in turn below it and stay lit.
 */
function MakingPicture({ settled = false }: { settled?: boolean }) {
  return (
    <div className="sx-make-picture" aria-hidden="true" data-settled={settled || undefined} data-testid="create-making-picture">
      <div className="sx-make-sheet">
        <div className="sx-make-sheet-top">
          <span className="sx-make-dot" />
          <span className="sx-make-title-bar" />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} className="sx-make-row" style={{ ['--i' as string]: i }}>
            <span className="sx-make-row-track">
              <span className="sx-make-row-line" />
              <span className="sx-make-tip" />
            </span>
            <span className="sx-make-row-check">
              <Check size={12} strokeWidth={3.2} />
            </span>
          </div>
        ))}
        <span className="sx-make-publish">
          <span className="sx-make-publish-face">Publish</span>
        </span>
      </div>
      <ol className="sx-make-beats">
        <li>Write</li>
        <li>Check</li>
        <li>Publish</li>
      </ol>
    </div>
  )
}
