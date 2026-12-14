import { act } from '@testing-library/react'
import {
  applyPendingDevState,
  requestDevState,
  setDevStateReloadForTest,
  type DevStateRequest,
} from '../core/dev/devStateStore'

/**
 * Does what the States panel does in a browser: keeps the request, "loads the page again"
 * (jsdom cannot, so a stub counts it), and applies it the way the site does at start.
 * Returns where the site would open.
 */
export async function switchDevState(req: DevStateRequest | string): Promise<string | null> {
  const request: DevStateRequest = typeof req === 'string' ? { kind: 'preset', id: req } : req
  let reloads = 0
  setDevStateReloadForTest(() => {
    reloads += 1
  })
  let target: string | null = null
  await act(async () => {
    const asked = await requestDevState(request)
    if (reloads !== (asked ? 1 : 0)) throw new Error(`expected ${asked ? 'one page load' : 'no page load'}, saw ${reloads}`)
    target = asked ? applyPendingDevState('dev') : null
  })
  setDevStateReloadForTest(null)
  return target
}
