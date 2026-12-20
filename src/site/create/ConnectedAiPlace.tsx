import { useAi } from '../ai/aiStore'
import { ConnectionsSection } from '../ai/ConnectionsSection'

/**
 * The Create page's Connected AI place, under How to Connect Your AI. It appears once an AI is connected, so a person
 * with none sees only the steps.
 */
export function ConnectedAiPlace() {
  const { connections } = useAi()
  const hasAi = connections.status === 'ready' && connections.list.length > 0
  if (!hasAi) return null
  return (
    <div className="sx-create-connected" data-testid="create-connected">
      <ConnectionsSection />
    </div>
  )
}
