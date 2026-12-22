// Problems people report, kept 30 days. Anyone on Syntax may send one; only the holder of the read key may read them
// (`npm run reports`).
import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { desc, eq, lte, notInArray } from 'drizzle-orm'
import { reportSchema } from '@syntax-platform/course/reports'
import type { Db } from './db/index.ts'
import { problemReports as rows } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { log } from './log.ts'

const KEPT_MS = 30 * 86400_000
const KEPT = 500
/** For the whole server, so no address or account is noted. */
const PER_MINUTE = 20

export async function sweepReports(db: Db) {
  await db.delete(rows).where(lte(rows.received, new Date(Date.now() - KEPT_MS)))
  await db.delete(rows).where(notInArray(rows.id, db.select({ id: rows.id }).from(rows).orderBy(desc(rows.received)).limit(KEPT)))
}

export function reportRoutes(db: Db, origins: readonly string[], key = process.env.SYNTAX_REPORT_READ_KEY) {
  const app = new Hono()
  let [reset, count] = [0, 0]
  app.post('/', bodyLimit({ maxSize: 64 * 1024 }), async c => {
    if (!origins.includes(c.req.header('origin') ?? '')) return c.json({ code: 'not_allowed', error: 'A report is sent from Syntax.' }, 403)
    if (Date.now() >= reset) [reset, count] = [Date.now() + 60_000, 0]
    if (++count > PER_MINUTE) return c.json({ code: 'too_many', error: 'Many reports are arriving. Try again in a minute.' }, 429)
    const report = reportSchema.safeParse(await c.req.json().catch(() => null))
    if (!report.success) {
      log('warn', 'report.refused', { fields: report.error.issues.map(issue => issue.path.join('.')).slice(0, 5) })
      return c.json({ code: 'bad_input', error: 'Syntax could not read this report.' }, 400)
    }
    await db.insert(rows).values({ id: report.data.id, received: new Date(), kind: 'report', body: report.data }).onConflictDoNothing()
    log('info', 'report.received', { reportId: report.data.id, lines: report.data.lines.length })
    return c.json({ id: report.data.id }, 201)
  })
  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    if (!key || key.length < 32) return c.notFound()
    const [given, wanted] = [Buffer.from(c.req.header('authorization') ?? ''), Buffer.from(`Bearer ${key}`)]
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return c.json({ code: 'not_signed_in', error: 'Reading reports needs the read key.' }, 401)
    await next()
  })
  app.get('/', async c => {
    const reports = await db.select().from(rows).where(eq(rows.kind, 'report')).orderBy(desc(rows.received)).limit(100)
    return c.json({ reports: reports.map(({ received, body }) => ({ ...body as object, received: toMs(received) })) })
  })
  return app
}
