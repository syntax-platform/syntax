import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { and, desc, eq, gt, lte } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { problemReports as rows } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { isReport } from '../../src/site/core/dev/reports/reportFormat.ts'

const lifetime = 7 * 86400_000
export const sweepReports = (db: Db) => db.delete(rows).where(lte(rows.received, new Date(Date.now() - lifetime)))

export function reportRoutes(db: Db, origin = process.env.SYNTAX_REPORT_ORIGIN, key = process.env.SYNTAX_REPORT_READ_KEY) {
  const app = new Hono()
  let reset = 0
  let count = 0
  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    if (!origin || !key || key.length < 32) return c.notFound()
    if (c.req.method === 'POST') {
      if (c.req.header('origin') !== origin || c.req.header('content-type') !== 'application/json') return c.body(null, 403)
      // Global ceiling for this single process. No IP or account identifier retained.
      if (Date.now() >= reset) {
        reset = Date.now() + 60_000
        count = 0
      }
      if (++count > 60) return c.body(null, 429)
    } else {
      const supplied = Buffer.from(c.req.header('authorization') ?? '')
      const expected = Buffer.from('Bearer ' + key)
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return c.body(null, 401)
    }
    await next()
  })
  app.post('/', bodyLimit({ maxSize: 256 * 1024 }), async c => {
    const body: unknown = await c.req.json().catch(() => null)
    if (!isReport(body)) return c.body(null, 400)
    await db.insert(rows).values({ id: body.id, received: new Date(), kind: body.kind, body }).onConflictDoNothing()
    return c.json({ id: body.id }, 201)
  })
  app.get('/', async c => {
    const items = await db.select({ id: rows.id, received: rows.received, kind: rows.kind })
      .from(rows).where(gt(rows.received, new Date(Date.now() - lifetime))).orderBy(desc(rows.received)).limit(100)
    return c.json(items.map(item => ({ ...item, received: toMs(item.received) })))
  })
  app.get('/:id', async c => {
    const [row] = await db.select().from(rows).where(and(eq(rows.id, c.req.param('id')), gt(rows.received, new Date(Date.now() - lifetime))))
    return row ? c.json(row.body) : c.notFound()
  })
  return app
}
