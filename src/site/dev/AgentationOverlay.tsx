import { Agentation } from 'agentation'
import type { SyntaxChannel } from '../channel'

export interface AgentationOverlayProps {
  channel: SyntaxChannel
}

export default function AgentationOverlay({ channel }: AgentationOverlayProps) {
  const appName = channel === 'beta' ? 'Syntax Beta' : 'Syntax Dev'
  // Do not pass useHashLocation: agentation keys its entire toolbar subtree on
  // pathname + hash when enabled, which unmounts and remounts the shadow DOM
  // and styles synchronously on every hash route switch.
  return <Agentation appName={appName} />
}
