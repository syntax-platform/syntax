// The MCP server an AI app talks to: one tool per course action, and the course card.
import { CLIENT_CAPABILITIES_META_KEY, ProtocolError, ProtocolErrorCode, Server, type CallToolResult, type ServerContext, type Tool } from '@modelcontextprotocol/server'
import { ACTIONS, MCP_APP_MIME_TYPE, MCP_APP_RESOURCE_URI, codeOf, inputJsonSchema, type ActionName } from '@syntax-platform/course/actions'
import type { FirstQuestions } from '@syntax-platform/course/first-questions'
import { z } from 'zod'
import { bulletsFor, readsBoth, type AppName } from './apps.ts'
import { cardFor, courseLink, type Read } from './card.ts'
import type { Answered, Connection } from './connection.ts'
import { askFirst, questionsResource, QUESTIONS_URI, readQuestions, START_COURSE, started, withStart } from './first-questions.ts'
import type { McpOptions } from './http.ts'
import { dayRunOf, isDayRun, type Session } from './session.ts'
import { CORE, DESCRIPTION, DOES, INSTRUCTIONS, SUBJECTS } from './guidance.ts'
import { keep, serve, SKILLS_EXTENSION } from './skills.ts'
import { cardHtml as ownCard, VERSION } from './own.ts'
import { answerData, answerSchema, answerText, refusalText, halfway } from './words.ts'

/** The tools that draw a card under the answer. Only these, so a chat holds one card per piece of work. */
const DRAWS_CARD = new Set<string>(['create_course', 'write_lesson', 'edit_course', 'publish_course'] satisfies ActionName[])
/** The calls whose answer carries the course for the card: those, and what the card itself calls or follows. */
const TELLS_CARD = new Set<string>([...DRAWS_CARD, 'person_edit', 'allow_publish', 'take_back', 'undo', 'redo'] satisfies (ActionName | string)[])

/** The calls that change nothing, whatever way they are sent. */
const READS = new Set<string>([...(Object.keys(ACTIONS) as ActionName[]).filter(name => ACTIONS[name].method === 'GET'), 'check_course'])

const appOnly = (name: ActionName) => 'appOnly' in ACTIONS[name]
/** The card reads the whole course itself, and a host lets it call only a tool that is listed. The model reads by lesson. */
const FOR_THE_CARD = (name: ActionName) => appOnly(name) || name === 'read_course'
const NAMES = (Object.keys(ACTIONS) as ActionName[]).filter(name => !('httpOnly' in ACTIONS[name]))
/** The calls that write over or take away what was there. All of them can be undone, which no hint can say. */
const REPLACES = new Set<string>(['edit_course', 'person_edit', 'undo', 'redo', 'undo_run', 'take_back'] satisfies ActionName[])
/** The calls that answer with their run, for undo_run. */
const CHANGES = new Set<string>(['create_course', 'write_lesson', 'edit_course', 'publish_course', 'undo', 'redo', 'person_edit', 'allow_publish', 'take_back'] satisfies ActionName[])
/** What a host may tell the person before a call. Only publishing reaches other people. */
const hintsOf = (name: ActionName) => ({ readOnlyHint: READS.has(name), destructiveHint: REPLACES.has(name), openWorldHint: name === 'publish_course' })
/** "read_outline" is "Read Outline". */
const titleOf = (name: string) => name.split('_').map(word => word[0]!.toUpperCase() + word.slice(1)).join(' ')
/** The tool that starts a course names the subjects that are open. */
function takes(name: ActionName): Tool['inputSchema'] {
  const schema = inputJsonSchema(name) as Tool['inputSchema'] & { properties?: Record<string, { description?: string }> }
  if (name === 'plan_course') schema.properties!.subject!.description = `One of: ${SUBJECTS.map(({ key }) => key).join(', ')}. A course that exists may be of another.`
  return schema
}
const TOOLS = NAMES.filter(name => FOR_THE_CARD(name) || !('quiet' in ACTIONS[name])).map(name => ({
  name,
  title: titleOf(name),
  description: DOES[name],
  annotations: hintsOf(name),
  inputSchema: takes(name),
  ...(DRAWS_CARD.has(name) ? { _meta: { ui: { resourceUri: MCP_APP_RESOURCE_URI }, 'ui/resourceUri': MCP_APP_RESOURCE_URI } } : {}),
  // The host hides a card-only tool from the model.
  ...(FOR_THE_CARD(name) ? { _meta: { ui: { visibility: ['app'] } } } : { outputSchema: answerSchema(name) as Tool['outputSchema'] }),
}))

/** The MCP Apps extension a host declares when it draws cards. */
const APPS_EXTENSION = 'io.modelcontextprotocol/ui'
export const drawsCards = (capabilities: unknown) => !!(capabilities as { extensions?: Record<string, unknown> } | undefined)?.extensions?.[APPS_EXTENSION]

const says = (text: string, isError = false): CallToolResult => ({ content: [{ type: 'text', text }], ...(isError ? { isError } : {}) })

const dayRunHolds = (aiName: string) => `all ${aiName} did to this course that day (UTC), in any chat`
const WHICH_RUN = 'Send the runId that the answer to your own change gave. If you do not have it, take changes back one at a time with undo.'
const notHere = (message: string) => new ProtocolError(ProtocolErrorCode.InvalidParams, message)

/**
 * One server for both ways a host may speak. Up to 2025-11-25 it starts a session, which says whether it draws cards.
 * From 2026-07-28 each request says what the host can do, and over HTTP there is no session: pass null.
 */
export function toolServer(session: Session | null, connection: Connection, options: Pick<McpOptions, 'site' | 'log' | 'cardHtml' | 'name' | 'more'> & { app?: AppName | null }): Server {
  const { site, log, more, cardHtml = ownCard } = options
  const added = new Set(more?.tools.map(tool => tool.name))
  const skills = more?.skills?.length ? serve(more.skills) : undefined
  const hint = keep(!!more)
  const mine = { ...hint, cacheScope: 'private' as const }
  const draws = ({ mcpReq: { envelope } }: ServerContext) => (envelope ? drawsCards((envelope as Record<string, unknown>)[CLIENT_CAPABILITIES_META_KEY]) : !!session?.drawsCards)
  const server = new Server({ name: options.name ?? 'syntax', title: 'Syntax', description: DESCRIPTION, websiteUrl: site, version: VERSION }, {
    capabilities: { tools: {}, resources: {}, ...(skills && { prompts: {}, extensions: { [SKILLS_EXTENSION]: {} } }) },
    instructions: more ? `${more.instructions}\n\n${INSTRUCTIONS}` : INSTRUCTIONS,
    // The tools are not the same for a host that draws cards, so no two hosts share a copy.
    cacheHints: { 'server/discover': mine, 'tools/list': mine, ...(skills && { 'prompts/list': hint }), 'resources/list': mine, 'resources/read': hint },
  })

  // A host that draws no cards could show a card-only tool to the model, so it is not told of them.
  server.setRequestHandler('tools/list', (_request, ctx) => withStart(draws(ctx), {
    tools: [
      ...more?.tools.map(tool => ({ title: titleOf(tool.name), ...tool })) ?? [],
      ...TOOLS.filter(tool => !added.has(tool.name) && (draws(ctx) || !FOR_THE_CARD(tool.name))),
    ],
  }))

  server.setRequestHandler('resources/list', () => ({
    resources: [
      questionsResource,
      { uri: MCP_APP_RESOURCE_URI, name: 'Syntax course card', description: 'The course, playable, under your answer.', mimeType: MCP_APP_MIME_TYPE },
      ...skills?.all.map(({ uri, name, description }) => ({ uri, name, description, mimeType: 'text/markdown' })) ?? [],
    ],
  }))
  server.setRequestHandler('resources/read', async ({ params: { uri } }) => {
    log('info', 'mcp.resource_read', { uri })
    const text = skills?.at(uri)?.text
    if (text !== undefined) return { contents: [{ uri, mimeType: 'text/markdown', text }] }
    if (uri === QUESTIONS_URI) return readQuestions()
    if (uri !== MCP_APP_RESOURCE_URI) throw notHere(`There is nothing at ${uri}. resources/list gives what there is.`)
    return {
      contents: [{
        uri, mimeType: MCP_APP_MIME_TYPE, text: await cardHtml(),
        _meta: { ui: { availableDisplayModes: ['inline', 'fullscreen'], prefersBorder: false } },
      }],
    }
  })

  if (skills) {
    server.setRequestHandler('skills/list', { params: z.looseObject({}) }, () => ({ skills: skills.all.map(skill => skill.entry), ...hint }))
    server.setRequestHandler('skills/get', { params: z.looseObject({ uri: z.string() }) }, ({ uri }) => {
      const skill = skills.at(uri)
      if (!skill) throw notHere(`No skill at ${uri}. skills/list gives the skills.`)
      return { skill: skill.entry, ...hint }
    })
    server.setRequestHandler('prompts/list', () => ({ prompts: skills.all.map(({ name, description }) => ({ name, description })) }))
    server.setRequestHandler('prompts/get', ({ params: { name } }) => {
      const skill = skills.named(name)
      if (!skill) throw notHere(`No prompt named ${name}. prompts/list gives the prompts.`)
      return { description: skill.description, messages: [{ role: 'user', content: { type: 'text', text: skill.body } }] }
    })
  }

  server.setRequestHandler('tools/call', async ({ params }, ctx) => {
    const startedAt = Date.now()
    const onCards = draws(ctx)
    const runId = dayRunOf(connection.holder ?? connection.id, params.arguments?.courseId)
    if (more && added.has(params.name)) {
      connection.seen('called')
      try {
        const { text, refused } = await more.call(params.name, { ...params.arguments }, connection)
        log(refused ? 'warn' : 'info', 'mcp.tool', { tool: params.name, by: 'ai', runId, ms: Date.now() - startedAt, bytes: text.length })
        return says(text, refused)
      } catch (error) {
        log('error', 'mcp.tool_failed', { tool: params.name, runId, error: error instanceof Error ? error.stack : String(error) })
        return says('Something went wrong in Syntax, and it was logged. Look at how things are before you try again.', true)
      }
    }
    const starts = params.name === START_COURSE
    const name = (starts ? 'plan_course' : params.name) as ActionName
    if (!NAMES.includes(name)) {
      log('warn', 'mcp.tool_unknown', { tool: params.name.slice(0, 60), runId })
      const publish = /publish/i.test(params.name)
        ? ' Only the person decides to publish: tell them to press Publish in the card and Allow, then call publish_course; or to publish it themselves in Syntax.'
        : ''
      return says(`Unknown tool "${params.name}".${publish} The tools are: ${TOOLS.map(tool => tool.name).filter(n => !FOR_THE_CARD(n)).join(', ')}.`, true)
    }
    if (appOnly(name) && !onCards) {
      log('warn', 'mcp.app_only_refused', { tool: name, runId })
      return says(`Only the person, in the course card or in Syntax, can do "${name}".`, true)
    }
    // The card's own tools are the person's hand, not the AI's.
    const by = appOnly(name) ? 'person' : 'ai'
    if (by === 'ai') connection.seen('called')

    const args: Record<string, any> = { ...params.arguments, ...(starts ? { courseId: undefined, lessons: undefined, key: undefined } : {}) }
    if (name === 'person_edit') args.summary ||= `Edited in the card in ${connection.aiName}`

    if (name === 'undo_run' && !args.runId) {
      log('warn', 'mcp.run_not_named', { runId })
      return says(`Nothing was taken back. ${WHICH_RUN} A run is all ${connection.aiName} did to one course in one day (UTC), in any chat, and a course made that day goes too.`, true)
    }

    // An AI is not told of this edit, and may guess it. A whole course fills the chat, and what the person changed meanwhile would be lost.
    if (name === 'edit_course' && Array.isArray(args.ops) && args.ops.some((edit: { op?: unknown } | null) => edit?.op === 'course.replace')) {
      log('warn', 'mcp.whole_course_refused', { runId })
      return says('Nothing was saved. Do not send a course again that Syntax has: it fills this chat. Send only what changes, with page.set, page.add, page.remove or lesson.rename. For new lessons, call plan_course with this courseId, then write_lesson.', true)
    }

    let done: Answered
    let before: Answered | undefined
    try {
      if (name === 'edit_course' && onCards) before = await connection.act('read_course', { courseId: args.courseId }, 'ai', runId)
      done = await connection.act(name, args, by, runId)
      // The server does not say whether such a run exists, so neither does this.
      if (name === 'undo_run' && !done.ok && done.status === 403) done = { ...done, error: 'Nothing was taken back: that is not a run of yours.', next: WHICH_RUN }
      const bullets = name === 'plan_course' && bulletsFor(options.app, args)
      if (bullets && done.ok) done = { ok: true, answer: { ...done.answer, text: `${done.answer.text}\n\n${bullets}` } }
    } catch (error) {
      log('error', 'mcp.tool_failed', { tool: name, runId, error: error instanceof Error ? error.stack : String(error) })
      done = { ok: false, status: 500, error: 'Something went wrong in Syntax, and it was logged. Nothing was changed. Try the same call once more.' }
    }

    const asked = name === 'plan_course' && done.ok ? done.answer.questions as FirstQuestions | undefined : undefined
    if (done.ok && (starts || asked)) {
      log('info', 'mcp.tool', { tool: params.name, by, runId, asks: asked?.asks })
      return starts ? started(asked, onCards) : askFirst(asked!, onCards)
    }

    const tellsCard = TELLS_CARD.has(name) || (name === 'read_course' && onCards)
    const card = tellsCard
      ? await cardFor(connection, { name, args, answer: done.ok ? done.answer : null, ...(done.ok ? {} : { refused: done }), ...(before?.ok ? { before: (before.answer as unknown as Read).course } : {}), runId, site, startedAt })
        .catch(error => void log('error', 'mcp.card_failed', { tool: name, runId, error: String(error) }))
      : undefined

    let result: CallToolResult
    if (done.ok) {
      const answer = name === 'read_outline' ? { open: courseLink(site, args.courseId), ...done.answer } : done.answer
      const text = answerText(name, answer, card ?? undefined)
      const data = answerData(name, args, answer, card ?? undefined, runId, readsBoth(options.app))
      const run = name === 'undo_run' ? isDayRun(args.runId) && `\nThat was ${dayRunHolds(connection.aiName)}.`
        : CHANGES.has(name) && !halfway(name, answer) && `\nrunId: ${runId} (for undo_run: ${isDayRun(runId) ? dayRunHolds(connection.aiName) : 'only the making of this course'})`
      result = { ...says(text + (run || '')), ...(data ? { structuredContent: data } : {}) }
      // A lesson is read to be changed, so what a good page is comes with it.
      if (name === 'read_lesson') result.content.push({ type: 'text', text: CORE })
    } else {
      result = says(refusalText(done), true)
    }
    log(done.ok ? 'info' : 'warn', 'mcp.tool', {
      tool: name, by, runId, ms: Date.now() - startedAt, bytes: (result.content[0] as { text: string }).text.length,
      ...(done.ok ? {} : { refused: done.code ?? codeOf(done.status), why: done.problems?.map(p => p.at).slice(0, 5) }),
    })
    return card ? { ...result, _meta: { syntax: card } } : result
  })
  return server
}
