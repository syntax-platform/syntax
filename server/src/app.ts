// The HTTP door. Every route checks the caller, then calls the same functions in courses.ts that
// every other writer will use, so a change from the website, the CLI or an AI is checked, logged
// and announced the same way.
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { cors } from 'hono/cors'
import { randomUUID } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import * as courses from './courses.ts'
import type { Actor, Done, Role } from './courses.ts'
import type { Db } from './db/index.ts'
import { log, withRequestId } from './log.ts'
import { reportRoutes } from './reports.ts'
import { approve, clientOf, listConnections, oauthRoutes, revokeConnection, type OAuthUrls } from './oauth.ts'

type Env = { Variables: { caller: Caller; actor: Actor } }

/** A run is one AI's session of work: its changes share a run id so the steps panel can group them. */
const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/

export function createApp(db: Db, auth: AuthConfig, urls: OAuthUrls) {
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
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
    log('error', 'http.error', { path: c.req.path, error: error instanceof Error ? error.stack : String(error) })
    return c.json({ error: 'Something went wrong on the server. It was logged; try again.' }, 500)
  })

  // The website calls from its own address: only the origins a sign-in token may be made for are allowed.
  app.use(
    '*',
    cors({
      origin: (origin: string) => (auth.origins.includes(origin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type', 'x-request-id'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['x-request-id'],
      maxAge: 600,
    }),
  )

  app.use(bodyLimit({
    maxSize: 8 * 1024 * 1024,
    onError: c => c.json({ error: 'This request is too large. Send less than 8 MB at a time.' }, 413),
  }))

  app.get('/health', c => c.json({ ok: true }))
  app.route('/api/reports', reportRoutes(db))
  app.route('/', oauthRoutes(db, urls))
  app.get('/api/reference', c => c.json(courses.reference()))
  app.post('/api/check-page', async c => {
    const body = await json(c)
    return c.json(courses.checkPage(body.kind, body.input))
  })
  app.post('/api/check-course', async c => c.json(courses.checkWholeCourse((await json(c)).course)))
  app.get('/api/published/course/:id/:number?', async c => {
    const raw = c.req.param('number')
    if (raw !== undefined && !/^[1-9]\d{0,8}$/.test(raw)) return c.json({ error: 'Choose a release number starting at 1.' }, 400)
    const release = await courses.readRelease(db, c.req.param('id'), raw === undefined ? undefined : Number(raw))
    return release ? c.json(release) : c.json({ error: 'This release is unavailable. Ask the maker for a current link.' }, 404)
  })
  app.get('/api/published/:id', async c => {
    const release = await courses.readRelease(db, c.req.param('id'))
    if (!release) return c.json({ error: 'This course is not published.' }, 404)
    return c.json({ version: release.version, course: release.course })
  })

  /* everything below needs a signed-in caller */
  app.use('/api/*', async (c, next) => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = await authenticate(db, auth, bearer)
    if (!checked.ok) {
      log('warn', 'auth.refused', { path: c.req.path, reason: checked.reason })
      c.header('www-authenticate', `Bearer resource_metadata="${urls.server}/.well-known/oauth-protected-resource"`)
      return c.json({ error: `Not signed in: ${checked.reason}.` }, 401)
    }
    const { caller } = checked
    /* A person is a person. A connection is an AI, with an optional run id, unless it says it is the CLI. */
    let actor: Actor = { kind: 'person', id: caller.userId }
    if (caller.via === 'connection') {
      const run = c.req.header('x-syntax-run')
      if (run !== undefined && !RUN_ID.test(run)) return c.json({ error: 'X-Syntax-Run is letters, digits, - and _, at most 64.' }, 400)
      actor = {
        kind: c.req.header('x-syntax-actor') === 'cli' ? 'cli' : 'ai',
        id: caller.userId, connectionId: caller.connectionId, aiName: caller.app,
        ...(run ? { runId: run } : {}),
      }
    }
    c.set('caller', caller)
    c.set('actor', actor)
    await next()
  })

  const gate = async (c: Context<Env>, need: Role) => {
    const done = await courses.requireRole(db, c.req.param('id')!, c.get('caller').userId, need)
    return done.ok ? null : reply(c, done)
  }

  const personOnly = (c: Context<Env>, error = 'Only a person signed in on Syntax can do this.') =>
    c.get('caller').via === 'clerk' ? null : c.json({ error }, 403)

  app.get('/api/maker', async c => {
    const refused = personOnly(c, 'Sign in to Syntax to see your maker name.')
    return refused ?? c.json({ displayName: await courses.makerName(db, c.get('caller').userId) })
  })

  app.put('/api/maker', async c => {
    const refused = personOnly(c, 'Sign in to Syntax to change your maker name.')
    return refused ?? reply(c, await courses.setMakerName(db, c.get('caller').userId, (await json(c)).displayName))
  })

  app.get('/api/courses', async c => c.json({ courses: await courses.listCourses(db, c.get('caller').userId, c.req.query('removed') === '1') }))

  app.post('/api/runs/:id/undo', async c => reply(c, await courses.undoRun(db, c.get('actor'), c.req.param('id'))))

  app.post('/api/courses/:id/restore', async c => {
    const refused = personOnly(c, 'Ask the owner to put the course back from Removed.')
    return refused ?? reply(c, await courses.restoreCourse(db, c.req.param('id'), c.get('caller').userId))
  })

  app.post('/api/courses', async c => {
    const { course, requestId } = await json(c)
    return reply(c, await courses.createCourse(db, c.get('actor'), course, requestId), 201)
  })

  app.get('/api/courses/:id', async c => {
    const done = await courses.requireRole(db, c.req.param('id'), c.get('caller').userId, 'viewer')
    if (!done.ok) return reply(c, done)
    const row = await courses.readCourse(db, c.req.param('id'))
    if (!row || row.removedAt !== null) return c.json({ error: 'Ask the owner to put this course back from Removed.' }, 404)
    return c.json({ id: row.id, version: row.version, course: row.document, role: done.role, linkAccess: row.linkAccess, listed: row.listed, publishedVersion: row.publishedVersion })
  })

  // An AI reads a course in pieces: the outline first, then one lesson at a time.
  const readable = async (c: Context<Env>) => {
    const done = await courses.requireRole(db, c.req.param('id')!, c.get('caller').userId, 'viewer')
    if (!done.ok) return { refused: reply(c, done) }
    const row = await courses.readCourse(db, c.req.param('id')!)
    if (!row || row.removedAt !== null) return { refused: c.json({ error: 'Ask the owner to put this course back from Removed.' }, 404) }
    return { row }
  }

  app.get('/api/courses/:id/outline', async c => {
    const { refused, row } = await readable(c)
    return refused ?? c.json(courses.outlineOf(row!.document, row!.version))
  })

  app.get('/api/courses/:id/lessons/:lessonId', async c => {
    const { refused, row } = await readable(c)
    return refused ?? reply(c, courses.lessonOf(row!.document, row!.version, c.req.param('lessonId')))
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
    if (body.summary !== undefined && typeof body.summary !== 'string') return c.json({ error: 'summary must be one line of text.' }, 400)
    const id = c.req.param('id')
    return reply(c, await courses.applyCourseOps(db, id, c.get('actor'), body.ops, body.baseVersion as number | undefined, body.summary as string | undefined, body.requestId))
  })

  app.post('/api/courses/:id/undo', async c => {
    const refused = await gate(c, 'editor')
    if (refused) return refused
    const { version, requestId } = await json(c)
    if (version !== undefined && !Number.isSafeInteger(version)) return c.json({ error: 'version must be a whole number.' }, 400)
    return reply(c, await courses.undoChange(db, c.req.param('id'), c.get('actor'), version as number | undefined, requestId))
  })

  app.post('/api/courses/:id/redo', async c => {
    const refused = await gate(c, 'editor')
    return refused ?? reply(c, await courses.redoChange(db, c.req.param('id'), c.get('actor'), (await json(c)).requestId))
  })

  app.post('/api/courses/:id/publish', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const courseId = c.req.param('id')
    const signInRequired = personOnly(c, 'Only the person can publish. Ask them to press Publish in Syntax.')
    if (signInRequired) {
      log('warn', 'course.publish_refused', { courseId, kind: c.get('actor').kind })
      return signInRequired
    }
    return reply(c, await courses.publishCourse(db, courseId, c.get('caller').userId, (await json(c)).note, urls.site))
  })

  app.get('/api/courses/:id/members', async c => {
    const refused = await gate(c, 'viewer')
    return refused ?? c.json({ members: await courses.listMembers(db, c.req.param('id')) })
  })

  app.put('/api/courses/:id/members', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const body = await json(c)
    const { userId, role } = body
    if (typeof userId !== 'string' || !userId || !('role' in body)) {
      log('warn', 'course.member_role_missing', { courseId: c.req.param('id') })
      return c.json({ error: 'Send { userId, role }: the Clerk user id and editor, commenter, viewer or null.' }, 400)
    }
    return reply(c, await courses.setMember(db, c.req.param('id'), userId, role))
  })

  app.get('/api/courses/:id/runs', async c => {
    const refused = await gate(c, 'viewer')
    return refused ?? c.json({ runs: await courses.listRuns(db, c.req.param('id')) })
  })

  app.put('/api/courses/:id/runs/:runId', async c => {
    const refused = await gate(c, 'editor')
    if (refused) return refused
    if (!RUN_ID.test(c.req.param('runId'))) return c.json({ error: 'A run id is letters, digits, - and _, at most 64.' }, 400)
    return reply(c, await courses.setRun(db, c.get('actor'), c.req.param('runId'), await json(c)))
  })

  app.put('/api/courses/:id/link', async c => {
    const refused = await gate(c, 'owner')
    return refused ?? reply(c, await courses.setLinkAccess(db, c.req.param('id'), (await json(c)).access))
  })

  /* Connecting an AI: the website's approval screen and Profile's list. Only a signed-in person,
     never a connection, may allow or remove connections. */
  app.get('/api/connect/app', async c => {
    const client = await clientOf(db, c.req.query('client_id'))
    return client ? c.json({ name: client.name }) : c.json({ error: 'This AI app is not registered with Syntax.' }, 404)
  })
  app.post('/api/connect', async c => {
    const refused = personOnly(c)
    if (refused) return refused
    const body = await json(c)
    const done = await approve(db, c.get('caller').userId, body, body.allow === true)
    return done.ok ? c.json({ redirect: done.redirect }) : c.json({ error: done.description }, done.status)
  })
  app.get('/api/connections', async c => personOnly(c) ?? c.json({ connections: await listConnections(db, c.get('caller').userId) }))
  app.delete('/api/connections/:id', async c => {
    const refused = personOnly(c)
    if (refused) return refused
    if (!(await revokeConnection(db, c.get('caller').userId, c.req.param('id')))) return c.json({ error: 'There is no such connection.' }, 404)
    return c.json({ ok: true })
  })

  return app
}

async function json(c: Context): Promise<Record<string, unknown>> {
  const text = await c.req.text()
  if (!text) return {}
  try {
    const body: unknown = JSON.parse(text)
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>
  } catch {
    // A partial request must never mean "undo the latest change".
  }
  throw new HTTPException(400, { message: 'This request could not be read. Send one complete JSON object.' })
}

function reply<T extends object>(c: Context, done: Done<T>, status: 200 | 201 = 200) {
  if (!done.ok) {
    const { ok: _ok, status: code, ...body } = done
    return c.json(body, code)
  }
  const { ok: _ok, ...rest } = done as { ok: true } & T
  return c.json(rest, status)
}
