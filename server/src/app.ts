// The HTTP door. Every route checks the caller, then calls the same functions in courses.ts that
// every other writer will use, so a change from the website, the CLI or an AI is checked, logged
// and announced the same way.
import { sql } from 'drizzle-orm'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { cors } from 'hono/cors'
import { randomUUID } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import { listCommunityCourses } from './community.ts'
import * as courses from './courses.ts'
import { ACTIONS, codeOf, type ActionName } from '@syntax-platform/course/actions'
import { runAction } from './door.ts'
import type { Actor, Done, Role } from './courses.ts'
import type { Db } from './db/index.ts'
import { log, withRequestId } from './log.ts'
import { checkLessonUnlocked, readCourseLocks } from './locks.ts'
import { mcpRoutes, type McpOptions } from './mcp.ts'
import { rateLimit, securityHeaders, type RateLimitOptions } from './rateLimit.ts'
import { readLatestReleaseWithOwner } from './releases.ts'
import { reportRoutes } from './reports.ts'
import { approve, clientOf, dismissRemovedConnection, listConnections, oauthRoutes, revokeConnection, type OAuthUrls } from './oauth.ts'
import { ensureUser } from './users.ts'

type Env = { Variables: { caller: Caller; actor: Actor } }

export interface AppOptions {
  mcp?: McpOptions
  rateLimit?: RateLimitOptions
}

/** A run is one AI's session of work: its changes share a run id so the steps panel can group them. */
const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/

/** `admins` are the accounts that may make another account official (SYNTAX_ADMIN_USER_IDS). */
export function createApp(
  db: Db,
  auth: AuthConfig,
  urls: OAuthUrls,
  admins: readonly string[] = [],
  mcpOptions?: McpOptions,
  rateLimitOptions?: RateLimitOptions,
) {
  const app = new Hono<Env>()
  const startedAt = Date.now()
  // Railway names the commit it built from GitHub. A server uploaded by hand has none, and /health says so.
  const commit = process.env.RAILWAY_GIT_COMMIT_SHA || null

  /** A route for one of the course actions: its input is the JSON body (or a GET's query) and the path's words. */
  const act = (name: ActionName, status: 200 | 201 = 200) => async (c: Context<Env>) => {
    const body = ACTIONS[name].method === 'POST' ? await json(c) : c.req.query()
    const { id, ...words } = c.req.param() as Record<string, string>
    // The routes say :id; the action names it (courseId, runId).
    const idName = /:(\w+)/.exec(ACTIONS[name].path)?.[1]
    const input = { ...body, ...words, ...(id !== undefined && idName ? { [idName]: id } : {}) }
    const done = await runAction(db, c.get('caller') ?? null, c.get('actor') ?? null, name, input, urls.site)
    return done.ok ? c.json(done.answer, status) : reply(c, done)
  }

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
    if (error instanceof HTTPException) return c.json({ code: codeOf(error.status), error: error.message }, error.status)
    log('error', 'http.error', { path: c.req.path, error: error instanceof Error ? error.stack : String(error) })
    return c.json({ code: 'server_error', error: 'Something went wrong on the server. It was logged; try again.' }, 500)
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

  app.use('*', securityHeaders())
  if (rateLimitOptions && rateLimitOptions.max > 0) {
    app.use('*', rateLimit(rateLimitOptions))
  }

  app.use(bodyLimit({
    maxSize: 8 * 1024 * 1024,
    onError: c => refuse(c, 413, 'This request is too large. Send less than 8 MB at a time.'),
  }))

  app.get('/health', async c => {
    try {
      await db.execute(sql`select 1`)
      return c.json({ ok: true, db: 'ok', uptimeSec: Math.floor((Date.now() - startedAt) / 1000), commit })
    } catch (error) {
      log('error', 'health.db_failed', { error: error instanceof Error ? error.message : String(error) })
      return c.json({ ok: false, db: 'error', commit }, 503)
    }
  })
  app.get('/api/community', async c => {
    const subject = c.req.query('subject')
    const q = c.req.query('q')
    const rawLimit = c.req.query('limit')
    const rawOffset = c.req.query('offset')
    const limit = rawLimit !== undefined && /^\d+$/.test(rawLimit) ? Number(rawLimit) : undefined
    const offset = rawOffset !== undefined && /^\d+$/.test(rawOffset) ? Number(rawOffset) : undefined
    return c.json(await listCommunityCourses(db, { subject, q, limit, offset }))
  })
  app.route('/api/reports', reportRoutes(db))
  app.route('/', oauthRoutes(db, urls))
  app.route('/mcp', mcpRoutes(db, auth, urls, mcpOptions))
  app.get('/api/reference', act('list_kinds'))
  app.get('/api/guide', act('guide'))
  app.get('/api/reference/:kind', act('read_kind'))
  app.post('/api/check-course', act('check_course'))
  app.get('/api/published/course/:id/lessons/:lessonId', async c => {
    const release = await readLatestReleaseWithOwner(db, c.req.param('id'))
    if (!release) return refuse(c, 404, 'This release is unavailable. Ask the maker for a current link.')
    const lessonId = c.req.param('lessonId')
    const lessonResult = courses.lessonOf(release.course, release.version, lessonId)
    if (!lessonResult.ok) return reply(c, lessonResult)
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = bearer ? await authenticate(db, auth, bearer) : null
    const userId = checked?.ok ? checked.caller.userId : null
    const isAuthor = userId !== null && userId === release.ownerId
    const locked = await checkLessonUnlocked(db, c.req.param('id'), lessonId, release.course, userId, isAuthor)
    if (locked) return reply(c, locked)
    return c.json({ number: release.number, version: release.version, lesson: lessonResult.lesson })
  })
  app.get('/api/published/course/:id/:number?', async c => {
    const raw = c.req.param('number')
    if (raw !== undefined && !/^[1-9]\d{0,8}$/.test(raw)) return refuse(c, 400, 'Choose a release number starting at 1.')
    const release = await courses.readRelease(db, c.req.param('id'), raw === undefined ? undefined : Number(raw))
    return release ? c.json(release) : refuse(c, 404, 'This release is unavailable. Ask the maker for a current link.')
  })
  app.get('/api/makers/:makerId', async c => {
    const profile = await courses.readPublicProfile(db, c.req.param('makerId'))
    return profile ? c.json(profile) : refuse(c, 404, 'There is no maker with that id.')
  })

  /* everything below needs a signed-in caller */
  app.use('/api/*', async (c, next) => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = await authenticate(db, auth, bearer)
    if (!checked.ok) {
      log('warn', 'auth.refused', { path: c.req.path, reason: checked.reason })
      c.header('www-authenticate', `Bearer resource_metadata="${urls.server}/.well-known/oauth-protected-resource"`)
      return c.json({ code: 'not_signed_in', error: `Not signed in: ${checked.reason}.` }, 401)
    }
    const { caller } = checked
    await ensureUser(db, caller.userId, { role: admins.includes(caller.userId) ? 'admin' : 'learner' })
    /* A person is a person. A connection is an AI, with an optional run id, unless it says it is the CLI. */
    let actor: Actor = { kind: 'person', id: caller.userId }
    if (caller.via === 'connection') {
      const run = c.req.header('x-syntax-run')
      if (run !== undefined && !RUN_ID.test(run)) return refuse(c, 400, 'X-Syntax-Run is letters, digits, - and _, at most 64.')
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
    c.get('caller').via === 'clerk' ? null : refuse(c, 403, error)

  app.get('/api/maker', async c => {
    const refused = personOnly(c, 'Sign in to Syntax to see your maker name.')
    return refused ?? c.json(await courses.makerInfo(db, c.get('caller').userId))
  })

  app.put('/api/maker', async c => {
    const refused = personOnly(c, 'Sign in to Syntax to change your maker name.')
    return refused ?? reply(c, await courses.setMakerName(db, c.get('caller').userId, (await json(c)).displayName))
  })

  app.put('/api/makers/:userId/official', async c => {
    const refused = personOnly(c)
    if (refused) return refused
    const adminId = c.get('caller').userId
    if (!admins.includes(adminId)) {
      log('warn', 'maker.official_refused', { userId: adminId })
      return refuse(c, 403, 'Only an admin of Syntax can make an account official.')
    }
    return reply(c, await courses.setOfficial(db, adminId, c.req.param('userId'), (await json(c)).official))
  })

  app.get('/api/progress', act('read_progress'))
  app.post('/api/progress', act('sync_progress'))
  app.delete('/api/progress', act('clear_progress'))
  app.delete('/api/account', act('delete_account'))

  app.get('/api/courses/:id/locks', async c => {
    const locks = await readCourseLocks(db, c.get('caller').userId, c.req.param('id'))
    return locks ? c.json(locks) : refuse(c, 404, 'There is no course with that id, or it is not shared with you.')
  })

  app.get('/api/courses', act('list_courses'))
  app.get('/api/removed', async c => c.json({ courses: await courses.listCourses(db, c.get('caller').userId, true) }))

  app.get('/api/runs', async c => {
    const status = c.req.query('status')
    if (status !== undefined && status !== 'working' && status !== 'finished' && status !== 'stopped')
      return refuse(c, 400, 'status must be working, finished or stopped.')
    return c.json({ runs: await courses.listAccountRuns(db, c.get('caller').userId, status as courses.RunStatus | undefined) })
  })

  app.post('/api/runs/:id/undo', act('undo_run'))

  app.post('/api/courses/:id/restore', async c => {
    const refused = personOnly(c, 'Ask the owner to put the course back from Removed.')
    return refused ?? reply(c, await courses.restoreCourse(db, c.req.param('id'), c.get('caller').userId))
  })

  app.post('/api/courses', act('create_course', 201))

  app.get('/api/courses/:id', act('read_course'))
  app.get('/api/courses/:id/outline', act('read_outline'))
  app.get('/api/courses/:id/lessons/:lessonId', act('read_lesson'))

  app.get('/api/courses/:id/changes', async c => {
    const refused = await gate(c, 'viewer')
    if (refused) return refused
    const raw = c.req.query('after') ?? '0'
    if (!/^\d{1,9}$/.test(raw)) return refuse(c, 400, 'after must be a version number, like ?after=3.')
    return c.json({ changes: await courses.changesAfter(db, c.req.param('id'), Number(raw)) })
  })

  app.post('/api/courses/:id/ops', act('edit_course'))
  app.get('/api/courses/:id/session', act('read_session'))
  app.post('/api/courses/:id/allow-publish', act('allow_publish'))
  app.post('/api/courses/:id/publish-allowed', act('publish_course'))
  app.post('/api/courses/:id/take-back', act('take_back'))
  app.post('/api/courses/:id/undo', act('undo'))
  app.post('/api/courses/:id/redo', act('redo'))

  app.post('/api/courses/:id/publish', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const courseId = c.req.param('id')
    const signInRequired = personOnly(c, 'Only the person can publish. Ask them to press Publish in Syntax.')
    if (signInRequired) {
      log('warn', 'course.publish_refused', { courseId, kind: c.get('actor').kind })
      return signInRequired
    }
    return reply(c, await courses.publishCourse(db, courseId, c.get('caller').userId, (await json(c)).note))
  })

  app.post('/api/courses/:id/unpublish', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const signInRequired = personOnly(c, 'Only the person can unpublish. Ask them to do it in Syntax.')
    return signInRequired ?? reply(c, await courses.unpublishCourse(db, c.req.param('id'), c.get('caller').userId))
  })

  app.delete('/api/courses/:id', async c => {
    const refused = await gate(c, 'owner')
    if (refused) return refused
    const signInRequired = personOnly(c, 'Only the person can remove a course. Ask them to do it in Syntax.')
    return signInRequired ?? reply(c, await courses.removeCourse(db, c.req.param('id'), c.get('caller').userId))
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
      return refuse(c, 400, 'Send { userId, role }: the Clerk user id and editor, commenter, viewer or null.')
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
    if (!RUN_ID.test(c.req.param('runId'))) return refuse(c, 400, 'A run id is letters, digits, - and _, at most 64.')
    const body = await json(c)
    return reply(c, await courses.setRun(db, c.get('actor'), c.req.param('runId'), { ...body, courseId: c.req.param('id') }))
  })

  app.put('/api/courses/:id/link', async c => {
    const refused = await gate(c, 'owner')
    return refused ?? reply(c, await courses.setLinkAccess(db, c.req.param('id'), (await json(c)).access))
  })

  /* Connecting an AI: the website's approval screen and Profile's list. Only a signed-in person,
     never a connection, may allow or remove connections. */
  app.get('/api/connect/app', async c => {
    const client = await clientOf(db, c.req.query('client_id'))
    return client ? c.json({ name: client.name }) : refuse(c, 404, 'This AI app is not registered with Syntax.')
  })
  app.post('/api/connect', async c => {
    const refused = personOnly(c)
    if (refused) return refused
    const body = await json(c)
    const done = await approve(db, c.get('caller').userId, body, body.allow === true)
    return done.ok ? c.json({ redirect: done.redirect }) : refuse(c, done.status, done.description)
  })
  app.get('/api/connections', async c => personOnly(c) ?? c.json(await listConnections(db, c.get('caller').userId)))
  /* Removes a connection, or for one Syntax already removed, stops telling the person about it. */
  app.delete('/api/connections/:id', async c => {
    const refused = personOnly(c)
    if (refused) return refused
    const { userId } = c.get('caller')
    const id = c.req.param('id')
    if (!(await revokeConnection(db, userId, id)) && !(await dismissRemovedConnection(db, userId, id)))
      return refuse(c, 404, 'There is no such connection.')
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

/** A refusal written here, in the same shape as every action's: a code from the one list and words for the person. */
function refuse(c: Context, status: 400 | 403 | 404 | 413, error: string) {
  return c.json({ code: codeOf(status), error }, status)
}

function reply<T extends object>(c: Context, done: Done<T>, status: 200 | 201 = 200) {
  if (!done.ok) {
    const { ok: _ok, status, code, ...body } = done
    return c.json({ code: code ?? codeOf(status), ...body }, status)
  }
  const { ok: _ok, ...rest } = done as { ok: true } & T
  return c.json(rest, status)
}
