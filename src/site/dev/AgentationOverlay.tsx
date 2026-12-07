import { Agentation } from 'agentation'
import type { SyntaxChannel } from '../channel'

export interface AgentationOverlayProps {
  channel: SyntaxChannel
}

export default function AgentationOverlay({ channel }: AgentationOverlayProps) {
  const appName = channel === 'beta' ? 'Syntax Beta' : 'Syntax Dev'
  return <Agentation useHashLocation appName={appName} />
}
