// The MCP endpoint (/mcp) on the course server: Streamable HTTP via the official MCP SDK.
// One tool per action in packages/course/src/actions.ts, each running through server/src/door.ts.
// One MCP session equals one run. An AI publishes only on the person's permission from the card;
// unpublishing, removing and restoring stay person-only.
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import {
  CallToolRequestSchema,
  ErrorCode,
  McpError,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import type { CourseDoc, OpCall } from '@syntax-platform/course'
import { INSTRUCTIONS, SKILLS } from '@syntax-platform/course/directions'
import { z } from 'zod'
import {
  ACTIONS,
  MCP_APP_MIME_TYPE,
  MCP_APP_RESOURCE_URI,
  inputJsonSchema,
  type ActionName,
  type CourseJobOutline,
  type CourseJobSnapshot,
  type CourseWindowPage,
  type JobPlace,
} from '@syntax-platform/course/actions'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import { events, makerForOwner, outlineOf, readCourse, readRun, setRun, type Actor, type Fail } from './courses.ts'
import type { Db } from './db/index.ts'
import { runAction } from './door.ts'
import { log } from './log.ts'
import { sessionClosed, sessionOpened, toolCalled } from './presence.ts'
import type { OAuthUrls } from './oauth.ts'
import { ensureUser } from './users.ts'

const ACTION_NAMES = Object.keys(ACTIONS) as ActionName[]
const WRITE_ACTIONS = new Set<ActionName>(['create_course', 'edit_course', 'undo', 'redo'])
/** The tools that show the card. Only these three, so a chat holds one card per piece of work (create-together point 9). */
const UI_ACTIONS = new Set<ActionName>(['create_course', 'edit_course', 'publish_course'])
/** Small courses ship every page in `_meta.syntax`; larger courses send touched pages + full outline. */
const FULL_PAGES_LIMIT = 12
export const DEFAULT_APP_HTML_PATH = fileURLToPath(new URL('../../dist/mcp-app/course-window-1.html', import.meta.url))

const appOnly = (name: ActionName) => 'appOnly' in ACTIONS[name]
const httpOnly = (name: ActionName) => 'httpOnly' in ACTIONS[name]
const MCP_ACTION_NAMES = ACTION_NAMES.filter(name => !httpOnly(name))
const TOOLS = MCP_ACTION_NAMES.map(name => ({
  name,
  description: ACTIONS[name].does,
  inputSchema: inputJsonSchema(name) as { type: 'object'; properties?: Record<string, object>; required?: string[] },
  ...(UI_ACTIONS.has(name)
    ? { _meta: { ui: { resourceUri: MCP_APP_RESOURCE_URI }, 'ui/resourceUri': MCP_APP_RESOURCE_URI } }
    : {}),
  // Hosts hide an app-only tool from the model; only the card calls it (MCP Apps, `visibility`).
  ...(appOnly(name) ? { _meta: { ui: { visibility: ['app'] } } } : {}),
}))
/** The MCP Apps extension a host declares when it draws cards (`io.modelcontextprotocol/ui`). */
const APPS_EXTENSION = 'io.modelcontextprotocol/ui'

/** Skills served to the AI (SEP-2640, `io.modelcontextprotocol/skills`) and as plain resources for hosts without it. */
const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'
const SKILL_TTL_MS = 60 * 60_000
const SERVED_SKILLS = SKILLS.map(skill => {
  const uri = `skill://${skill.name}/SKILL.md`
  const bytes = Buffer.from(skill.text, 'utf8')
  return {
    ...skill,
    uri,
    entry: {
      uri,
      frontmatter: { name: skill.name, description: skill.description },
      resources: [{ uri, digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`, size: bytes.length }],
    },
  }
})
const SkillsListRequest = z.object({ method: z.literal('skills/list'), params: z.object({ cursor: z.string().optional() }).passthrough().optional() })
const SkillsGetRequest = z.object({ method: z.literal('skills/get'), params: z.object({ uri: z.string() }).passthrough() })

export interface McpOptions {
  /** Idle timeout before an abandoned session closes itself and stops its run. Default 5 minutes. */
  idleMs?: number
  /** Maximum concurrent open MCP sessions per account; oldest idle sessions are evicted when full. Default 16. */
  maxSessionsPerUser?: number
  /** Built single-file HTML bundle for ui://syntax/course-window-1.html. */
  appHtmlPath?: string
}

const DEFAULT_IDLE_MS = 30 * 60_000
const DEFAULT_MAX_SESSIONS_PER_USER = 16

interface Session {
  id: string
  runId: string
  userId: string
  connectionId: string | null
  aiName: string | null
  actor: Actor
  caller: Caller
  touchedRun: boolean
  startedAt: number
  lastUsedAt: number
  idleTimer: NodeJS.Timeout | null
  /** Open GET streams. While one is open the host is listening, so the session never idles out. */
  streams: number
  server: Server
  transport: WebStandardStreamableHTTPServerTransport
}

function actorFrom(caller: Caller, runId: string): Actor {
  if (caller.via === 'connection') {
    return { kind: 'ai', id: caller.userId, connectionId: caller.connectionId, aiName: caller.app, runId }
  }
  return { kind: 'person', id: caller.userId, runId }
}

function formatRefusal(done: Fail, sessionRunId?: string): string {
  const lines = [done.error]
  if (done.problems?.length) {
    for (const p of done.problems.slice(0, 8)) {
      const fix = p.fix && p.fix !== p.message ? ` ${p.fix}` : ''
      lines.push(`- ${p.at}: ${p.message}${fix}`)
    }
    if (done.problems.length > 8) lines.push(`- and ${done.problems.length - 8} more problems.`)
  }
  if (done.next) lines.push(done.next)
  if (sessionRunId && done.status === 403 && /belongs to someone else/i.test(done.error)) {
    lines.push(`Your current session runId is "${sessionRunId}".`)
  }
  return lines.join('\n')
}

function formatWriteText(name: ActionName, answer: Record<string, unknown>, snapshot: CourseJobSnapshot): string | null {
  const title = snapshot.courseName ? `"${snapshot.courseName}"` : 'course'
  if (name === 'create_course') {
    const lessons = snapshot.outline?.lessons.length ?? 0
    const pages = snapshot.outline?.lessons.reduce((n, l) => n + l.pages.length, 0) ?? 0
    return `Created ${title} (courseId: ${answer.id}, version: ${answer.version}, ${lessons} lesson${lessons === 1 ? '' : 's'}, ${pages} page${pages === 1 ? '' : 's'}).`
  }
  if (name === 'edit_course') {
    const change = answer.change as { ops?: unknown[]; summary?: string | null } | undefined
    const n = change?.ops?.length ?? 1
    const note = change?.summary ? `: ${change.summary}` : ''
    return `Saved version ${answer.version} of ${title} (courseId: ${snapshot.courseId}, ${n} edit${n === 1 ? '' : 's'}${note}).`
  }
  if (name === 'undo') {
    const change = answer.change as { undoes?: number | null } | undefined
    return `Undid version ${change?.undoes ?? '?'} on ${title} (courseId: ${snapshot.courseId}, now version ${answer.version}).`
  }
  if (name === 'redo') {
    const change = answer.change as { undoes?: number | null } | undefined
    return `Redid version ${change?.undoes ?? '?'} on ${title} (courseId: ${snapshot.courseId}, now version ${answer.version}).`
  }
  if (name === 'undo_run') {
    const undone = (answer.undone as { id: string; name: string }[] | undefined) ?? []
    const kept = (answer.kept as { id: string; name: string; reason: string }[] | undefined) ?? []
    const parts = [`Undid ${undone.length} course${undone.length === 1 ? '' : 's'}.`]
    if (kept.length) parts.push(`Kept ${kept.length}: ${kept.map(k => `${k.name} (${k.reason})`).join('; ')}.`)
    return parts.join(' ')
  }
  if (name === 'person_edit') return `Saved the person's edit as version ${answer.version} of ${title}.`
  if (name === 'allow_publish') return String(answer.guide)
  if (name === 'take_back') return `The person took ${title} back: it is no longer published.`
  if (name === 'publish_course') {
    return `Published ${title} as release ${answer.number}, shown under "${answer.shownName}". Learners find it at ${answer.url}. Tell the person it is live; they can take it back in the card or in Syntax Create.`
  }
  return null
}

function originAllowed(origin: string, auth: AuthConfig, urls: OAuthUrls): boolean {
  if (auth.origins.includes(origin)) return true
  try {
    return new URL(urls.server).origin === origin
  } catch {
    return false
  }
}

function touchedKeysFromOps(ops: unknown): Set<string> {
  const keys = new Set<string>()
  if (!Array.isArray(ops)) return keys
  const visit = (call: unknown) => {
    if (!call || typeof call !== 'object') return
    const c = call as Partial<OpCall> & { args?: Record<string, any> }
    const args = c.args
    if (!args || typeof args !== 'object') return
    if (c.op === 'batch' && Array.isArray(args.calls)) {
      for (const nested of args.calls) visit(nested)
    } else if (c.op === 'page.add' && typeof args.lessonId === 'string' && typeof args.page?.id === 'string') {
      keys.add(`${args.lessonId}/${args.page.id}`)
    } else if (c.op === 'page.set' && typeof args.lessonId === 'string' && typeof args.pageId === 'string') {
      keys.add(`${args.lessonId}/${args.pageId}`)
    } else if (c.op === 'page.move' && typeof args.pageId === 'string') {
      const lid = typeof args.toLessonId === 'string' ? args.toLessonId : typeof args.lessonId === 'string' ? args.lessonId : null
      if (lid) keys.add(`${lid}/${args.pageId}`)
    } else if (c.op === 'lesson.add' && typeof args.id === 'string' && typeof args.firstPage?.id === 'string') {
      keys.add(`${args.id}/${args.firstPage.id}`)
    }
  }
  for (const call of ops) visit(call)
  return keys
}

function allWindowPages(doc: CourseDoc): CourseWindowPage[] {
  const out: CourseWindowPage[] = []
  for (const lesson of doc.lessons) {
    for (const page of lesson.pages) out.push({ lessonId: lesson.id, lessonName: lesson.name, page })
  }
  return out
}

function resolvePlace(doc: CourseDoc, courseId: string, lessonId: string | null, pageId: string | null): JobPlace {
  const lesson = lessonId ? doc.lessons.find(l => l.id === lessonId) : undefined
  const pageIdx = lesson && pageId ? lesson.pages.findIndex(p => p.id === pageId) : -1
  return {
    courseId,
    courseName: doc.name,
    lessonId: lesson?.id ?? lessonId,
    lessonName: lesson?.name ?? null,
    pageId: pageIdx >= 0 ? lesson!.pages[pageIdx]!.id : pageId,
    pageNumber: pageIdx >= 0 ? pageIdx + 1 : null,
  }
}

export function mcpRoutes(db: Db, auth: AuthConfig, urls: OAuthUrls, options: McpOptions = {}) {
  const idleMs = options.idleMs ?? DEFAULT_IDLE_MS
  const maxSessionsPerUser = options.maxSessionsPerUser ?? DEFAULT_MAX_SESSIONS_PER_USER
  const appHtmlPath = options.appHtmlPath
    ?? (process.env.SYNTAX_MCP_APP_DIR ? path.join(process.env.SYNTAX_MCP_APP_DIR, 'course-window-1.html') : DEFAULT_APP_HTML_PATH)
  const app = new Hono()
  const sessions = new Map<string, Session>()

  const clearIdle = (session: Session) => {
    if (session.idleTimer) {
      clearTimeout(session.idleTimer)
      session.idleTimer = null
    }
  }

  const endRunIfWorking = (session: Session, status: 'finished' | 'stopped') => {
    if (!session.touchedRun) return
    void readRun(db, session.runId).then(run => {
      if (run && run.status === 'working') {
        return setRun(db, session.actor, session.runId, { status })
      }
    }).catch(() => undefined)
  }

  const closeSession = (session: Session, reason: 'idle_closed' | 'evicted' | 'revoked') => {
    if (!sessions.delete(session.id)) return
    clearIdle(session)
    if (session.connectionId) sessionClosed(session.connectionId, session.id)
    if (reason !== 'revoked') endRunIfWorking(session, 'stopped')
    log('info', `mcp.session_${reason}`, { sessionId: session.id, runId: session.runId, userId: session.userId, connectionId: session.connectionId })
    void session.transport.close().catch(() => undefined)
    void session.server.close().catch(() => undefined)
  }

  const armIdle = (session: Session) => {
    clearIdle(session)
    if (session.streams > 0) return
    session.idleTimer = setTimeout(() => closeSession(session, 'idle_closed'), idleMs)
    session.idleTimer.unref()
  }

  // Disconnecting an AI immediately closes any active MCP session for that connection.
  const onRevoked = (connectionId: string) => {
    for (const session of [...sessions.values()]) {
      if (session.connectionId !== connectionId) continue
      closeSession(session, 'revoked')
    }
  }
  events.on('connection_revoked', onRevoked)

  // Defend against DNS rebinding and browser CSRF: if an Origin header is sent, it must be an allowed origin.
  app.use('*', async (c, next) => {
    const origin = c.req.header('origin')
    if (origin && !originAllowed(origin, auth, urls)) {
      log('warn', 'mcp.origin_refused', { origin })
      return c.json({ code: 'not_allowed', error: 'This origin is not allowed to reach Syntax MCP.' }, 403)
    }
    await next()
  })

  app.use(
    '*',
    cors({
      origin: (origin: string) => (originAllowed(origin, auth, urls) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['mcp-session-id'],
    }),
  )

  async function buildSnapshot(
    session: Session,
    name: ActionName,
    args: Record<string, unknown>,
    answer: Record<string, unknown> | null,
    problems?: readonly { pageId?: string; message: string; fix?: string }[],
  ): Promise<CourseJobSnapshot> {
    const run = session.touchedRun ? await readRun(db, session.runId) : null
    const now = Date.now()
    const courseId =
      (typeof args.courseId === 'string' ? args.courseId : null) ??
      (name === 'create_course' && typeof answer?.id === 'string' ? answer.id : null) ??
      run?.courseId ??
      null
    const row = courseId ? await readCourse(db, courseId) : null
    const liveRow = row && row.removedAt === null ? row : null
    const maker = await makerForOwner(db, liveRow ? liveRow.ownerId : session.userId)
    const aiName = session.aiName ?? 'Syntax'

    let outline: CourseJobOutline | null = null
    let pages: CourseWindowPage[] | undefined
    let active: JobPlace | null = null

    if (liveRow) {
      const doc = liveRow.document
      outline = { lessons: outlineOf(doc, liveRow.version).lessons }
      const totalPages = doc.lessons.reduce((sum, l) => sum + l.pages.length, 0)
      const lessonId = run?.lessonId ?? (typeof args.lessonId === 'string' ? args.lessonId : null)
      const pageId = run?.pageId ?? null
      active = resolvePlace(doc, liveRow.id, lessonId, pageId)

      if (name === 'read_lesson' && typeof args.lessonId === 'string') {
        const lesson = doc.lessons.find(l => l.id === args.lessonId)
        if (lesson) pages = lesson.pages.map(page => ({ lessonId: lesson.id, lessonName: lesson.name, page }))
      } else if (totalPages <= FULL_PAGES_LIMIT || name === 'create_course' || name === 'read_course') {
        pages = allWindowPages(doc)
      } else if (name === 'edit_course' || name === 'person_edit') {
        const touched = touchedKeysFromOps(args.ops)
        pages = allWindowPages(doc).filter(p => touched.has(`${p.lessonId}/${p.page.id}`))
      } else {
        // Keep payload bounded on undo/redo for large courses: send active page if known.
        pages = active.lessonId && active.pageId
          ? allWindowPages(doc).filter(p => p.lessonId === active!.lessonId && p.page.id === active!.pageId)
          : []
      }
    }

    const encodedId = courseId ? encodeURIComponent(courseId) : null
    return {
      runId: session.runId,
      aiName,
      connected: true,
      state: run?.status ?? 'finished',
      line: run?.summary ?? (typeof args.summary === 'string' ? args.summary : null),
      startedAt: run?.startedAt ?? session.startedAt,
      updatedAt: run?.updatedAt ?? now,
      endedAt: run?.endedAt ?? null,
      courseId,
      courseName: liveRow?.document.name ?? null,
      courseStatus: liveRow?.listed ? 'published' : 'draft',
      version: liveRow?.version ?? (typeof answer?.version === 'number' ? answer.version : null),
      publishedVersion: liveRow?.publishedVersion ?? null,
      maker,
      active,
      outline,
      ...(pages ? { pages } : {}),
      ...(problems?.length ? { problems } : {}),
      ...(encodedId
        ? {
            urls: {
              publish: `${urls.site}/create?publish=${encodedId}`,
              create: `${urls.site}/create?course=${encodedId}`,
              ...(liveRow?.listed ? { open: `${urls.site}/course/${encodedId}` } : {}),
            },
          }
        : {}),
    }
  }

  function createSession(caller: Caller): Session {
    const id = randomUUID()
    const runId = `mcp_${id.replace(/-/g, '').slice(0, 32)}`
    const actor = actorFrom(caller, runId)
    const server = new Server(
      { name: 'syntax-course-server', version: '0.1.0' },
      { capabilities: { tools: {}, resources: {}, extensions: { [SKILLS_EXTENSION]: {} } }, instructions: INSTRUCTIONS },
    )

    const now = Date.now()
    const session: Session = {
      id,
      runId,
      userId: caller.userId,
      connectionId: caller.via === 'connection' ? caller.connectionId : null,
      aiName: caller.via === 'connection' ? caller.app : null,
      actor,
      caller,
      touchedRun: false,
      startedAt: now,
      lastUsedAt: now,
      idleTimer: null,
      streams: 0,
      server,
      transport: null as unknown as WebStandardStreamableHTTPServerTransport,
    }

    const sessionDrawsCards = () =>
      !!(server.getClientCapabilities() as { extensions?: Record<string, unknown> } | undefined)?.extensions?.[APPS_EXTENSION]

    // An app-only tool is listed only to a host that draws cards; one that does not could show it to the model.
    server.setRequestHandler(ListToolsRequestSchema, async () => {
      return { tools: sessionDrawsCards() ? TOOLS : TOOLS.filter(tool => !appOnly(tool.name)) }
    })

    server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: MCP_APP_RESOURCE_URI,
          name: 'Syntax Course Window',
          description: 'Live interactive Syntax course preview card.',
          mimeType: MCP_APP_MIME_TYPE,
        },
        ...SERVED_SKILLS.map(skill => ({ uri: skill.uri, name: skill.name, description: skill.description, mimeType: 'text/markdown' })),
      ],
    }))

    server.setRequestHandler(SkillsListRequest, async () => ({ skills: SERVED_SKILLS.map(skill => skill.entry), ttlMs: SKILL_TTL_MS, cacheScope: 'public' }))
    server.setRequestHandler(SkillsGetRequest, async request => {
      const skill = SERVED_SKILLS.find(s => s.uri === request.params.uri)
      if (!skill) throw new McpError(ErrorCode.InvalidParams, `No skill at ${request.params.uri}. skills/list gives the skills.`)
      return { skill: skill.entry, ttlMs: SKILL_TTL_MS, cacheScope: 'public' }
    })

    server.setRequestHandler(ReadResourceRequestSchema, async request => {
      const skill = SERVED_SKILLS.find(s => s.uri === request.params.uri)
      if (skill) return { contents: [{ uri: skill.uri, mimeType: 'text/markdown', text: skill.text }] }
      if (request.params.uri !== MCP_APP_RESOURCE_URI) {
        throw new Error(`Unknown resource: ${request.params.uri}`)
      }
      let html: string
      try {
        html = await readFile(appHtmlPath, 'utf8')
      } catch (err) {
        log('error', 'mcp.app_bundle_missing', { appHtmlPath, error: err instanceof Error ? err.message : String(err) })
        html = '<!doctype html><html><body><p>Syntax Course Window bundle is not built yet.</p></body></html>'
      }
      return {
        contents: [
          {
            uri: MCP_APP_RESOURCE_URI,
            mimeType: MCP_APP_MIME_TYPE,
            text: html,
            _meta: { ui: { availableDisplayModes: ['inline', 'fullscreen'], prefersBorder: false } },
          },
        ],
      }
    })

    server.setRequestHandler(CallToolRequestSchema, async request => {
      const name = request.params.name as ActionName
      if (!(name in ACTIONS) || httpOnly(name)) {
        const publishHint = /publish/i.test(request.params.name)
          ? ' Only the person decides to publish: tell them to press Publish in the card, then publish_course once they allow it.'
          : ''
        return {
          isError: true,
          content: [{ type: 'text', text: `Unknown tool "${request.params.name}".${publishHint} The tools are: ${MCP_ACTION_NAMES.filter(n => !appOnly(n)).join(', ')}.` }],
        }
      }
      // App-only card tools (person_edit, allow_publish, take_back) are only callable from an MCP Apps card host or Clerk session.
      if (appOnly(name) && session.caller.via === 'connection' && !sessionDrawsCards()) {
        log('warn', 'mcp.app_only_refused', { tool: name, connectionId: session.connectionId, runId: session.runId })
        return {
          isError: true,
          content: [{ type: 'text', text: `Only the person in the Syntax course card or web app can call "${name}".` }],
        }
      }
      // The card's own tools are the person in the card, not the AI.
      if (session.connectionId && !appOnly(name)) toolCalled(session.connectionId, session.userId, db)
      const rawArgs = (request.params.arguments ?? {}) as Record<string, unknown>
      const args = name === 'undo_run' && !rawArgs.runId ? { ...rawArgs, runId: session.runId } : rawArgs
      // A person's edit in the card is theirs, outside the AI's run, so undo_run never takes it back.
      // The card's tools act as the person. Allowing publishing names the connection the permission is for.
      const actor: Actor = !appOnly(name) ? session.actor
        : name === 'allow_publish' && session.connectionId ? { kind: 'person', id: session.userId, connectionId: session.connectionId }
        : { kind: 'person', id: session.userId }
      const callArgs = name === 'person_edit' && !args.summary ? { ...args, summary: `Edited in the card in ${session.aiName ?? 'an AI app'}` } : args
      const done = await runAction(db, session.caller, actor, name, callArgs, urls.site)
      // A run is Working only while its write is made, and settles with the call: a host keeps its
      // session open long after the AI stopped, so an open session says nothing about working.
      if (done.ok && WRITE_ACTIONS.has(name)) {
        session.touchedRun = true
        await setRun(db, session.actor, session.runId, { status: 'finished' }).catch(() => undefined)
      }
      if (!done.ok) {
        log('warn', 'mcp.tool_refused', { tool: name, code: done.code, status: done.status, runId: session.runId })
        const courseId = typeof args.courseId === 'string' ? args.courseId : null
        const row = courseId ? await readCourse(db, courseId) : null
        const doc = row && row.removedAt === null ? row.document : null
        const problems = done.problems?.map(p => {
          const match = /^lessons\[(\d+)\]\.pages\[(\d+)\]/.exec(p.at)
          const pageId = match && doc ? doc.lessons[Number(match[1])]?.pages[Number(match[2])]?.id : undefined
          return { ...(pageId ? { pageId } : {}), message: p.message, ...(p.fix ? { fix: p.fix } : {}) }
        })
        const snapshot = UI_ACTIONS.has(name)
          ? await buildSnapshot(session, name, args, null, problems?.length ? problems : [{ message: done.error }])
          : undefined
        return {
          isError: true,
          content: [{ type: 'text', text: formatRefusal(done, name === 'undo_run' ? session.runId : undefined) }],
          ...(snapshot ? { _meta: { syntax: snapshot } } : {}),
        }
      }
      const answer = done.answer as Record<string, unknown>
      const snapshot = await buildSnapshot(session, name, args, answer)
      const writeText = formatWriteText(name, answer, snapshot)
      const structured =
        name === 'undo_run'
          ? { runId: session.runId, undone: answer.undone, kept: answer.kept }
          : snapshot.courseId
              ? { courseId: snapshot.courseId, version: snapshot.version, runId: session.runId }
              : undefined
      return {
        content: [{ type: 'text', text: writeText ?? JSON.stringify(done.answer) }],
        ...(structured ? { structuredContent: structured } : {}),
        _meta: { syntax: snapshot },
      }
    })

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => id,
      onsessioninitialized: () => {
        sessions.set(id, session)
        armIdle(session)
        if (session.connectionId) sessionOpened(session.connectionId, session.userId, id)
        log('info', 'mcp.session_started', { sessionId: id, runId, userId: session.userId, connectionId: session.connectionId })
      },
      onsessionclosed: () => {
        const wasOpen = sessions.delete(id)
        clearIdle(session)
        if (session.connectionId) sessionClosed(session.connectionId, id)
        if (wasOpen) endRunIfWorking(session, 'finished')
        log('info', 'mcp.session_closed', { sessionId: id, runId })
      },
    })
    session.transport = transport
    return session
  }

  app.all('/', async c => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = await authenticate(db, auth, bearer)
    if (!checked.ok) {
      log('warn', 'mcp.auth_refused', { reason: checked.reason })
      c.header('www-authenticate', `Bearer resource_metadata="${urls.server}/.well-known/oauth-protected-resource"`)
      return c.json({ code: 'not_signed_in', error: `Not signed in: ${checked.reason}.` }, 401)
    }
    const { caller } = checked
    await ensureUser(db, caller.userId)
    const sessionId = c.req.header('mcp-session-id')
    if (sessionId) {
      const existing = sessions.get(sessionId)
      if (!existing || existing.userId !== caller.userId) {
        return c.json({ code: 'not_found', error: 'This MCP session has ended. Start a new session with initialize.' }, 404)
      }
      const connId = caller.via === 'connection' ? caller.connectionId : null
      if (existing.connectionId !== connId) {
        return c.json({ code: 'not_allowed', error: 'This MCP session belongs to another connection. Start a new session.' }, 403)
      }
      existing.caller = caller
      existing.actor = actorFrom(caller, existing.runId)
      existing.lastUsedAt = Date.now()
      if (c.req.method === 'GET') {
        // The host holds this stream open to listen; it counts as connected until the stream ends.
        existing.streams++
        clearIdle(existing)
        c.req.raw.signal.addEventListener('abort', () => {
          existing.streams--
          if (sessions.has(existing.id)) armIdle(existing)
        }, { once: true })
      } else armIdle(existing)
      return existing.transport.handleRequest(c.req.raw)
    }
    if (c.req.method !== 'POST') {
      return c.json({ code: 'bad_input', error: 'Start an MCP session with an initialize POST first.' }, 400)
    }
    const userSessions: Session[] = []
    for (const s of sessions.values()) if (s.userId === caller.userId) userSessions.push(s)
    if (userSessions.length >= maxSessionsPerUser) {
      // Hosts like ChatGPT and Claude open new sessions across turns without sending DELETE.
      // Evict the least-recently-used idle sessions first so an account is never locked out.
      userSessions.sort((a, b) =>
        (a.streams > 0 ? 1 : 0) - (b.streams > 0 ? 1 : 0)
        || a.lastUsedAt - b.lastUsedAt
        || a.startedAt - b.startedAt,
      )
      const toEvict = userSessions.slice(0, userSessions.length - maxSessionsPerUser + 1)
      for (const old of toEvict) closeSession(old, 'evicted')
    }
    const session = createSession(caller)
    await session.server.connect(session.transport)
    return session.transport.handleRequest(c.req.raw)
  })

  return app
}
