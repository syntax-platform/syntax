// Create for someone who has made nothing yet: what it is for, then how to connect an AI, one step at a time.
import { ArrowRight, BookOpen, Sparkles, Wand2 } from 'lucide-react'
import { refreshConnections, useAi } from '../ai/aiStore'
import { Button } from '../ui/action'
import { Key } from '../ui/key'
import { AI_CHOICES } from './ai'
import { ConnectPanel, CONNECT_LEAD, CONNECT_TITLE } from './connect/ConnectPanel'
import { connectPath, type ConnectAi } from './createPlace'

const POINTS = [
  { icon: Wand2, title: 'Ask for Anything', body: 'Tell your AI what you want to learn, and it builds real lessons you can do.' },
  { icon: Sparkles, title: 'Connect It Once', body: 'After that you just ask, in the chat you already use.' },
  { icon: BookOpen, title: 'Ready in Your Library', body: 'Every course you make opens right here, on a computer or a phone.' },
] as const

type Go = (path: string) => void

export function FirstTime({ onNavigate }: { onNavigate: Go }) {
  return (
    <div className="sx-create-screen" data-testid="create-first-time">
      <header className="sx-create-head">
        <h1 className="sx-create-title">Make Your Own Course</h1>
        <p className="sx-create-lead">Your AI writes it. You learn it here.</p>
      </header>
      <div className="sx-create-marks" aria-hidden="true">
        {AI_CHOICES.map(choice => (
          <span key={choice.id} className="sx-connect-mark"><img src={choice.mark} alt="" width={24} height={24} /></span>
        ))}
      </div>
      <ul className="sx-create-points">
        {POINTS.map(({ icon: Icon, title, body }) => (
          <li key={title}>
            <span className="sx-create-point-icon" aria-hidden="true"><Icon size={18} strokeWidth={2} /></span>
            <span className="sx-connect-words">
              <span className="sx-connect-step-title">{title}</span>
              <span className="sx-connect-step-detail">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <Key data-testid="create-next" onClick={() => onNavigate(connectPath())}>
        Connect Your AI
        <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
      </Key>
    </div>
  )
}

export function ConnectFirst({ ai, onNavigate }: { ai: ConnectAi | null; onNavigate: Go }) {
  const { connections } = useAi()
  const problem = connections.status === 'problem' && connections.why !== 'signed-out' ? connections : null
  return (
    <div className="sx-create-screen" data-testid="create-connect">
      <header className="sx-create-head">
        <h1 className="sx-create-title">{CONNECT_TITLE}</h1>
        <p className="sx-create-lead">{CONNECT_LEAD}</p>
      </header>
      {problem && (
        <p className="sx-create-trouble" role="status" data-testid="create-trouble">
          <span>{problem.why === 'offline' ? "You're offline. Your AI can be connected once you're back." : 'Syntax cannot see your AI just now.'}</span>
          <Button size="compact" variant="outline" onClick={() => void refreshConnections()}>Try Again</Button>
        </p>
      )}
      <ConnectPanel ai={ai} onNavigate={onNavigate} />
    </div>
  )
}
