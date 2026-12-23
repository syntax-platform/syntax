// The portal's way in: POST /api/admin/<action>. Only a person signed in on Syntax's own website comes this way; an AI
// uses /mcp/admin. To everyone who does not run Syntax there is nothing here.
import { Hono, type Context } from 'hono'
import type { Caller } from '../auth.ts'
import { CHANGES, READS, type ChangeName, type ReadName } from './contract.ts'
import type { AdminDoor } from './door.ts'

type Env = { Variables: { caller: Caller } }

export function adminRoutes(
  door: AdminDoor,
  json: (c: Context) => Promise<Record<string, unknown>>,
  answer: (c: Context, result: Awaited<ReturnType<AdminDoor['change']>> | Awaited<ReturnType<AdminDoor['read']>>) => Response,
) {
  const app = new Hono<Env>()
  app.post('/:action', async c => {
    const caller = c.get('caller')
    const admin = caller.via === 'clerk' ? await door.admin(caller.userId) : null
    const name = c.req.param('action')
    // Whoever is signed in may ask this one: the website shows the way to the portal by it.
    if (name === 'who') return c.json({ power: admin?.power ?? null })
    if (!admin) return c.json({ code: 'not_found', error: 'There is nothing here.' }, 404)
    c.header('Cache-Control', 'no-store')
    const input = await json(c)
    if (name === 'decide') return answer(c, await door.decide(admin, String(input.requestId), input.agree === true) as Awaited<ReturnType<AdminDoor['change']>>)
    if (Object.hasOwn(READS, name)) return answer(c, await door.read(admin, name as ReadName, input))
    if (Object.hasOwn(CHANGES, name)) return answer(c, await door.change(admin, name as ChangeName, input))
    return c.json({ code: 'not_found', error: 'There is nothing here.' }, 404)
  })
  return app
}
