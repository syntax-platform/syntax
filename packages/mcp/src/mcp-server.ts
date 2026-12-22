import { createHash } from 'node:crypto'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import {
  ACTIONS,
  MCP_APP_MIME_TYPE,
  MCP_APP_RESOURCE_URI,
  inputJsonSchema,
  type ActionName,
  type CourseJobSnapshot,
} from '@syntax-platform/course/actions'
import { INSTRUCTIONS, SKILLS } from '@syntax-platform/course/directions'
import { z } from 'zod'
import type { ApiCallResult, RemoteCourse, SyntaxApiClient } from './api-client.js'
import { createCardHtmlLoader, type CardHtmlOptions } from './card-html.js'
import { buildSnapshot, mapProblemsForDoc } from './snapshot.js'

const ACTION_NAMES = Object.keys(ACTIONS) as ActionName[]
const WRITE_ACTIONS = new Set<ActionName>(['create_course', 'edit_course', 'undo', 'redo'])
const UI_ACTIONS = new Set<ActionName>(['create_course', 'edit_course', 'publish_course'])
const APPS_EXTENSION = 'io.modelcontextprotocol/ui'
const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'
const SKILL_TTL_MS = 60 * 60_000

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
  ...(appOnly(name) ? { _meta: { ui: { visibility: ['app'] } } } : {}),
}))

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

const SkillsListRequest = z.object({
  method: z.literal('skills/list'),
  params: z.object({ cursor: z.string().optional() }).passthrough().optional(),
})
const SkillsGetRequest = z.object({
  method: z.literal('skills/get'),
  params: z.object({ uri: z.string() }).passthrough(),
})

function formatRefusal(done: Extract<ApiCallResult, { ok: false }>, sessionRunId?: string): string {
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

function remoteCourseFromRead(courseId: string, answer: Record<string, unknown>): RemoteCourse | null {
  if (!answer.course || typeof answer.course !== 'object') return null
  return {
    id: typeof answer.id === 'string' ? answer.id : courseId,
    version: typeof answer.version === 'number' ? answer.version : 1,
    course: answer.course as RemoteCourse['course'],
    status: answer.status === 'published' ? 'published' : 'draft',
    listed: Boolean(answer.listed),
    publishedVersion: typeof answer.publishedVersion === 'number' ? answer.publishedVersion : null,
    maker: (answer.maker as RemoteCourse['maker'] | undefined) ?? null,
  }
}

export interface SyntaxMcpSessionConfig extends CardHtmlOptions {
  apiClient: SyntaxApiClient
  siteUrl: string
  runId: string
  startedAt?: number
  aiName?: string
  getToken: () => string | undefined
  onWriteCourse?: (courseId: string) => void
}

export function createSyntaxMcpServer(config: SyntaxMcpSessionConfig) {
  const startedAt = config.startedAt ?? Date.now()
  const loadCardHtml = createCardHtmlLoader(config)
  let lastCourseId: string | null = null

  const server = new Server(
    { name: 'syntax-course-server', version: '0.1.0' },
    { capabilities: { tools: {}, resources: {}, extensions: { [SKILLS_EXTENSION]: {} } }, instructions: INSTRUCTIONS },
  )

  const sessionDrawsCards = () =>
    !!(server.getClientCapabilities() as { extensions?: Record<string, unknown> } | undefined)?.extensions?.[APPS_EXTENSION]

  const resolveAiName = () => config.aiName ?? server.getClientVersion()?.name ?? 'Syntax'

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: sessionDrawsCards() ? TOOLS : TOOLS.filter(tool => !appOnly(tool.name)),
  }))

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: MCP_APP_RESOURCE_URI,
        name: 'Syntax Course Window',
        description: 'Live interactive Syntax course preview card.',
        mimeType: MCP_APP_MIME_TYPE,
      },
      ...SERVED_SKILLS.map(skill => ({
        uri: skill.uri,
        name: skill.name,
        description: skill.description,
        mimeType: 'text/markdown',
      })),
    ],
  }))

  server.setRequestHandler(SkillsListRequest, async () => ({
    skills: SERVED_SKILLS.map(skill => skill.entry),
    ttlMs: SKILL_TTL_MS,
    cacheScope: 'public',
  }))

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
    const html = await loadCardHtml()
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
        content: [{
          type: 'text',
          text: `Unknown tool "${request.params.name}".${publishHint} The tools are: ${MCP_ACTION_NAMES.filter(n => !appOnly(n)).join(', ')}.`,
        }],
      }
    }

    if (appOnly(name) && !sessionDrawsCards()) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Only the person in the Syntax course card or web app can call "${name}".` }],
      }
    }

    const rawArgs = (request.params.arguments ?? {}) as Record<string, unknown>
    const args = name === 'undo_run' && !rawArgs.runId ? { ...rawArgs, runId: config.runId } : rawArgs
    const aiName = resolveAiName()
    const callArgs = name === 'person_edit' && !args.summary ? { ...args, summary: `Edited in the card in ${aiName}` } : args

    if (name === 'person_edit') {
      const ops = callArgs.ops
      const wordsOnly = (call: unknown) => {
        if (!call || typeof call !== 'object') return false
        const c = call as { op?: unknown; args?: Record<string, unknown> }
        return (c.op === 'page.set' && c.args?.kind === undefined) || c.op === 'lesson.rename' || c.op === 'course.rename'
      }
      if (!Array.isArray(ops) || !ops.every(wordsOnly)) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'The card saves only page.set (without kind), lesson.rename and course.rename.' }],
        }
      }
    }

    const token = config.getToken()
    const done = await config.apiClient.callAction(name, callArgs, {
      token,
      runId: appOnly(name) ? undefined : config.runId,
    })

    if (!done.ok) {
      const courseId = typeof args.courseId === 'string' ? args.courseId : lastCourseId
      const remoteCourse = UI_ACTIONS.has(name) && courseId ? await config.apiClient.fetchCourse(courseId, token) : null
      const problems = mapProblemsForDoc(done.problems, remoteCourse?.course ?? null)
      const snapshot = UI_ACTIONS.has(name)
        ? buildSnapshot({
            runId: config.runId,
            aiName,
            startedAt,
            siteUrl: config.siteUrl,
            name,
            args: callArgs,
            answer: null,
            remoteCourse,
            problems: problems?.length ? problems : [{ message: done.error }],
          })
        : undefined
      return {
        isError: true,
        content: [{ type: 'text', text: formatRefusal(done, name === 'undo_run' ? config.runId : undefined) }],
        ...(snapshot ? { _meta: { syntax: snapshot } } : {}),
      }
    }

    const answer = done.answer
    const courseId =
      (typeof callArgs.courseId === 'string' ? callArgs.courseId : null) ??
      (name === 'create_course' && typeof answer.id === 'string' ? answer.id : null) ??
      lastCourseId

    if (WRITE_ACTIONS.has(name) && courseId) {
      lastCourseId = courseId
      config.onWriteCourse?.(courseId)
      await config.apiClient.updateRunStatus(courseId, config.runId, 'finished', token)
    }

    const remoteCourse =
      name === 'read_course' && courseId
        ? remoteCourseFromRead(courseId, answer)
        : courseId
          ? await config.apiClient.fetchCourse(courseId, token)
          : null

    const snapshot = buildSnapshot({
      runId: config.runId,
      aiName,
      startedAt,
      siteUrl: config.siteUrl,
      name,
      args: callArgs,
      answer,
      remoteCourse,
    })

    const writeText = formatWriteText(name, answer, snapshot)
    const structured =
      name === 'undo_run'
        ? { runId: config.runId, undone: answer.undone, kept: answer.kept }
        : snapshot.courseId
          ? { courseId: snapshot.courseId, version: snapshot.version, runId: config.runId }
          : undefined

    return {
      content: [{ type: 'text', text: writeText ?? JSON.stringify(answer) }],
      ...(structured ? { structuredContent: structured } : {}),
      _meta: { syntax: snapshot },
    }
  })

  return server
}
