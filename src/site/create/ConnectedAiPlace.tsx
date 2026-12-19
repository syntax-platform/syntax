import { useAi } from '../ai/aiStore'
import { ConnectionsSection } from '../ai/ConnectionsSection'
import { isDemoAllowed } from '../ai/demo/demoChoice'

/**
 * The Create page's Connected AI place, under How to Connect Your AI. It appears once an AI is connected, so a person
 * with none sees only the steps. While building, it also appears to hold the made-up AI work switch.
 */
export function ConnectedAiPlace() {
  const { connections } = useAi()
  const hasAi = connections.status === 'ready' && connections.list.length > 0
  if (!hasAi && !isDemoAllowed()) return null
  return (
    <div className="sx-create-connected" data-testid="create-connected">
      <ConnectionsSection />
    </div>
  )
}
