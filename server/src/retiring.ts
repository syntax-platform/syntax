// A server answer that used an old way in (packages/course/src/retiring.ts). Until the cut-off it works and says so
// in the standard Deprecation and Sunset headers; from the cut-off it is refused with what to do instead. The date
// is the switch: nobody turns anything off on the day.
import type { Context } from 'hono'
import { RETIRING, isCut, retiringHeaders, type RetiringId } from '@syntax-platform/course/retiring'
import { log } from './log.ts'

/** Call first in a handler for an old way in. A response means stop and send it. */
export function oldWayIn(c: Context, id: RetiringId, now = Date.now()): Response | null {
  const item = RETIRING[id]
  if (isCut(item, now)) {
    log('warn', 'retiring.refused', { id, path: c.req.path })
    return c.json({ code: 'not_found', error: item.after }, 410)
  }
  for (const [name, value] of Object.entries(retiringHeaders(item))) c.header(name, value)
  log('info', 'retiring.used', { id, path: c.req.path, cutOff: item.cutOff })
  return null
}
