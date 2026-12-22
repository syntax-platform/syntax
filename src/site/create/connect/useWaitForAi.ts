import { useEffect, useRef } from 'react'
import { refreshConnections, useAi } from '../../ai/aiStore'
import type { AiConnection } from '../../ai/types'
import { logInfo } from '../../core/log'
import { notify } from '../../notice/notify'

/** Between two looks at the account. Someone is in another window meanwhile, so this is how the page notices by itself. */
const LOOK_MS = 4000

/** While the steps are open: asks the account now and then, and calls `onArrived` once an AI has been added since. */
export function useWaitForAi(looking: boolean, onArrived: () => void): void {
  const { connections } = useAi()
  const before = useRef<Set<string> | null>(null)
  const arrived = useRef(onArrived)
  arrived.current = onArrived

  useEffect(() => {
    if (!looking) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' || document.hasFocus()) void refreshConnections({ quiet: true })
    }, LOOK_MS)
    return () => window.clearInterval(timer)
  }, [looking])

  useEffect(() => {
    if (connections.status !== 'ready') return
    const known = before.current
    before.current = new Set(connections.list.map(allowed))
    const added = known && connections.list.find(item => !known.has(allowed(item)))
    if (!added) return
    logInfo('create', 'create.ai_arrived', `${added.name} connected while its steps were open.`, { id: added.id })
    notify(`${added.name} is connected. Ask it for a course.`, { tone: 'success', source: 'create' })
    // Moving draws the next page at once, which React cannot do while it is still drawing this one.
    queueMicrotask(() => arrived.current())
  }, [connections])
}

/** One that is allowed again keeps its id. */
const allowed = (item: AiConnection) => `${item.id} ${item.allowedAt}`
