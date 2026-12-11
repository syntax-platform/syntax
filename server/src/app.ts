// The HTTP door. Every route checks the caller, then calls the same functions in courses.ts that
// every other writer will use, so a change from the website, the CLI or an AI is checked, logged
// and announced the same way.
import { randomUUID } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { authenticate, createApiKey, deleteApiKey, listApiKeys, type AuthConfig, type Caller } from './auth.ts'
import * as courses from './courses.ts'
import type { Actor, Done, Role } from './courses.ts'
import type { Db } from './db/index.ts'
import { log, withRequestId } from './log.ts'

type Env = { Variables: { caller: Caller; actor: Actor } }

/** A run is one AI's session of work: its changes share a run id so the steps panel can group them. */
const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/

export function createApp(db: Db, auth: AuthConfig) {
  const app = new Hono<Env>()

  app.use(async (c, next) => {
    const requestId = c.req.header('x-request-id')?.slice(0, 64) || randomUUID()
    c.header('x-request-id', requestId)
    const started = performance.now()
    await withRequestId(requestId, async () => {
      await next()
      log(c.res.status >= 500 ? 'error' : 'info', 'http.request', {
        method: c.req.method, path: c.req.path, status: c.res.status, ms: Math.round(performance.now() - started),
      })
    })
  })

  app.onError((error, c) => {
    log('error', 'http.error', { path: c.req.path, error: error instanceof Error ? error.stack : String(error) })
    return c.json({ error: 'Something went wrong on the server. It was logged; try again.' }, 500)
  })

  app.get('/health', c => c.json({ ok: true }))
  app.get('/api/reference', c => c.json(courses.reference()))
  app.post('/api/check-page', async c => {
    const body = await json(c)
    return c.json(courses.checkPage(body.kind, body.input))
  })
  app.get('/api/published/:id', async c => {
    const row = await courses.readCourse(db, c.req.param('id'))
    if (!row?.publishedDocument) return c.json({ error: 'This course is not published.' }, 404)
    return c.json({ version: row.publishedVersion, course: row.publishedDocument })
  })

  /* everything below needs a signed-in caller */
  app.use('/api/*', async (c, next) => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = await authenticate(db, auth, bearer)
    if (!checked.ok) {
      log('warn', 'auth.refused', { path: c.req.path, reason: checked.reason })
      return c.json({ error: `Not signed in: ${checked.reason}.` }, 401)
    }
    const { caller } = checked
    /* A person is a person. A key is the CLI unless it says it is an AI, with an optional run id. */
    let actor: Actor = { kind: 'person', id: caller.userId }
    if (caller.via === 'key') {
      const run = c.req.header('x-syntax-run')
      if (run !== undefined && !RUN_ID.test(run)) return c.json({ error: 'X-Syntax-Run is letters, digits, - and _, at most 64.' }, 400)
      actor = c.req.header('x-syntax-actor') === 'ai' ? { kind: 'ai', id: caller.userId, ...(run ? { runId: run } : {}) } : { kind: 'cli', id: caller.userId }
    }
    c.set('caller', caller)
    c.set('actor', actor)
    await next()
  })

  const gate = async (c: Context<Env>, need: Role) => {
    const done = await courses.requireRole(db, c.req.param('id')!, c.get('caller').userId, need)
    return done.ok ? null : reply(c, done)
  }

  app.get('/api/courses', async c => c.json({ courses: await courses.listCourses(db, c.get('caller').userId) }))

  app.post('/api/courses', async c => reply(c, await courses.createCourse(db, c.get('actor'), (await json(c)).course), 201))

  app.get('/api/courses/:id', async c => {
    const done = await courses.requireRole(db, c.req.param('id'), c.get('caller').userId, 'viewer')
    if (!done.ok) return reply(c, done)
    const row = (await courses.readCourse(db, c.req.param('id')))!
    return c.json({ id: row.id, version: row.version, course: row.document, role: done.role, linkAccess: row.linkAccess, publishedVersion: row.publishedVersion })
  })

  app.get('/api/courses/:id/changes', async c => {
    const refused = await gate(c, 'viewer')
    if (refused) return refused
    const raw = c.req.query('after') ?? '0'
    if (!/^\d{1,9}$/.test(raw)) return c.json({ error: 'after must be a version number, like ?after=3.' }, 400)
    return c.json({ changes: await courses.changesAfter(db, c.req.param('id'), Number(raw)) })
  })

  app.post('/api/courses/:id/ops', async c => {
    const refused = await gate(c, 'editor')
    if (refused) return refused
    const body = await json(c)
    if (body.baseVersion !== undefined && !Number.isSafeInteger(body.baseVersion))
      return c.json({ error: 'baseVersion must be a whole number: the version the ops were made against.' }, 400)
    return reply(c, await courses.applyCourseOps(db, c.req.param('id'), c.get('actor'), body.ops, body.baseVersion as number | undefined))
  })

  app.post('/api/courses/:id/undo', async c => {
    const refused = await gate(c, 'editor')
    if (refused) return refused
    const { version } = await json(c)
    if (version !== undefined && !Number.isSafeInteger(version)) return c.json({ error: 'version must be a whole number.' }, 400)
    return reply(c, await courses.undoChange(db, c.req.param('id'), c.get('actor'), version as number | undefined))
  })

  app.post('/api/courses/:id/redo', async c => {
    const refused = await gate(c, 'editor')
    return refused ?? reply(c, await courses.redoChange(db, c.req.param('id'), c.get('actor')))
  })

  app.post('/api/courses/:id/publish', async c => {
    const refused = await gate(c, 'owner')
    return refused ?? reply(c, await courses.publishCourse(db, c.req.param('id')))
  })

  app.get('/api/courses/:id/members', async c => {
    const refused = await gate(c, 'viewer')
    return refused ?? c.json({ members: await courses.listMembers(db, c.req.param('id')) })
  })

  app.put('/api/courses/:id/members/:userId', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const { role } = await json(c)
    return reply(c, await courses.setMember(db, c.req.param('id'), c.req.param('userId'), role ?? null))
  })

  app.put('/api/courses/:id/link', async c => {
    const refused = await gate(c, 'owner')
    return refused ?? reply(c, await courses.setLinkAccess(db, c.req.param('id'), (await json(c)).access))
  })

  /* API keys are made by a signed-in person, never by another key */
  app.post('/api/keys', async c => {
    if (c.get('caller').via !== 'clerk') return c.json({ error: 'Make API keys while signed in on Syntax, not with another key.' }, 403)
    const name = String((await json(c)).name ?? 'Key').slice(0, 80)
    const made = await createApiKey(db, c.get('caller').userId, name)
    log('info', 'key.created', { userId: c.get('caller').userId, keyId: made.id })
    return c.json({ ...made, note: 'This key is shown once. Store it now.' }, 201)
  })
  app.get('/api/keys', async c => c.json({ keys: await listApiKeys(db, c.get('caller').userId) }))
  app.delete('/api/keys/:id', async c => {
    if (!(await deleteApiKey(db, c.get('caller').userId, c.req.param('id')))) return c.json({ error: 'There is no key with that id.' }, 404)
    log('info', 'key.deleted', { userId: c.get('caller').userId, keyId: c.req.param('id') })
    return c.json({ ok: true })
  })

  return app
}

async function json(c: Context): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function reply<T extends object>(c: Context, done: Done<T>, status: 200 | 201 = 200) {
  if (!done.ok) return c.json({ error: done.error }, done.status)
  const { ok: _ok, ...rest } = done as { ok: true } & T
  return c.json(rest, status)
}
