// The MCP server an AI app talks to: one tool per course action, the skills, and the course card.
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema, ErrorCode, GetPromptRequestSchema, ListPromptsRequestSchema, ListResourcesRequestSchema,
  ListToolsRequestSchema, McpError, ReadResourceRequestSchema, type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js'
import { ACTIONS, MCP_APP_MIME_TYPE, MCP_APP_OLDER_URIS, MCP_APP_RESOURCE_URI, codeOf, inputJsonSchema, type ActionName } from '@syntax-platform/course/actions'
import { INSTRUCTIONS } from '@syntax-platform/course/directions'
import { z } from 'zod'
import { cardFor, courseLink, type Read } from './card.ts'
import type { Answered, Connection } from './connection.ts'
import type { McpOptions } from './http.ts'
import { runOf, type Session } from './session.ts'
import { KEEP, SKILLS_EXTENSION, served, skillAt, skillNamed } from './skills.ts'
import { answerData, answerText, refusalText } from './words.ts'

/** The tools that draw a card under the answer. Only these, so a chat holds one card per piece of work. */
const DRAWS_CARD = new Set<string>(['create_course', 'edit_course', 'publish_course'] satisfies ActionName[])
/** The calls whose answer carries the course for the card: those three, and what the card itself calls or follows. */
const TELLS_CARD = new Set<string>([...DRAWS_CARD, 'person_edit', 'allow_publish', 'take_back', 'undo', 'redo'] satisfies (ActionName | string)[])

const appOnly = (name: ActionName) => 'appOnly' in ACTIONS[name]
/** The card reads the whole course itself, and a host lets it call only a tool that is listed. The model reads by lesson. */
const FOR_THE_CARD = (name: ActionName) => appOnly(name) || name === 'read_course'
const NAMES = (Object.keys(ACTIONS) as ActionName[]).filter(name => !('httpOnly' in ACTIONS[name]))
const TOOLS = NAMES.filter(name => FOR_THE_CARD(name) || !('quiet' in ACTIONS[name])).map(name => ({
  name,
  description: ACTIONS[name].does,
  inputSchema: inputJsonSchema(name) as { type: 'object'; properties?: Record<string, object>; required?: string[] },
  ...(DRAWS_CARD.has(name) ? { _meta: { ui: { resourceUri: MCP_APP_RESOURCE_URI }, 'ui/resourceUri': MCP_APP_RESOURCE_URI } } : {}),
  // The host hides a card-only tool from the model.
  ...(FOR_THE_CARD(name) ? { _meta: { ui: { visibility: ['app'] } } } : {}),
}))

const SkillsList = z.object({ method: z.literal('skills/list'), params: z.object({ cursor: z.string().optional() }).passthrough().optional() })
const SkillsGet = z.object({ method: z.literal('skills/get'), params: z.object({ uri: z.string() }).passthrough() })

const says = (text: string, isError = false): CallToolResult => ({ content: [{ type: 'text', text }], ...(isError ? { isError } : {}) })

export function toolServer(session: Session, connection: Connection, options: Pick<McpOptions, 'site' | 'log' | 'cardHtml'>): Server {
  const { site, log } = options
  const runId = runOf(session, connection.id)
  const server = new Server({ name: 'syntax', version: '1.0.0' }, {
    capabilities: { tools: {}, resources: {}, prompts: {}, extensions: { [SKILLS_EXTENSION]: {} } },
    instructions: INSTRUCTIONS,
  })

  // A host that draws no cards could show a card-only tool to the model, so it is not told of them.
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: session.drawsCards ? TOOLS : TOOLS.filter(tool => !FOR_THE_CARD(tool.name)) }))

  server.setRequestHandler(ListResourcesRequestSchema, () => ({
    resources: [
      { uri: MCP_APP_RESOURCE_URI, name: 'Syntax course card', description: 'The course, playable, under your answer.', mimeType: MCP_APP_MIME_TYPE },
      ...served.map(({ uri, name, description }) => ({ uri, name, description, mimeType: 'text/markdown' })),
    ],
  }))
  server.setRequestHandler(ReadResourceRequestSchema, async ({ params: { uri } }) => {
    const skill = skillAt(uri)
    if (skill) return { contents: [{ uri, mimeType: 'text/markdown', text: skill.text }] }
    if (uri !== MCP_APP_RESOURCE_URI && !MCP_APP_OLDER_URIS.includes(uri)) throw new McpError(ErrorCode.InvalidParams, `There is nothing at ${uri}. resources/list gives what there is.`)
    return {
      contents: [{
        uri, mimeType: MCP_APP_MIME_TYPE, text: await options.cardHtml(),
        _meta: { ui: { availableDisplayModes: ['inline', 'fullscreen'], prefersBorder: false } },
      }],
    }
  })

  server.setRequestHandler(SkillsList, () => ({ skills: served.map(skill => skill.entry), ...KEEP }))
  server.setRequestHandler(SkillsGet, ({ params: { uri } }) => {
    const skill = skillAt(uri)
    if (!skill) throw new McpError(ErrorCode.InvalidParams, `No skill at ${uri}. skills/list gives the skills.`)
    return { skill: skill.entry, ...KEEP }
  })
  server.setRequestHandler(ListPromptsRequestSchema, () => ({ prompts: served.map(({ name, description }) => ({ name, description })) }))
  server.setRequestHandler(GetPromptRequestSchema, ({ params: { name } }) => {
    const skill = skillNamed(name)
    if (!skill) throw new McpError(ErrorCode.InvalidParams, `No prompt named ${name}. prompts/list gives the prompts.`)
    return { description: skill.description, messages: [{ role: 'user', content: { type: 'text', text: skill.body } }] }
  })

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const startedAt = Date.now()
    const name = params.name as ActionName
    if (!NAMES.includes(name)) {
      log('warn', 'mcp.tool_unknown', { tool: params.name.slice(0, 60), runId })
      const publish = /publish/i.test(params.name)
        ? ' Only the person decides to publish: tell them to press Publish in the card and Allow, then call publish_course; or to publish it themselves in Syntax.'
        : ''
      return says(`Unknown tool "${params.name}".${publish} The tools are: ${TOOLS.map(tool => tool.name).filter(n => !FOR_THE_CARD(n)).join(', ')}.`, true)
    }
    if (appOnly(name) && !session.drawsCards) {
      log('warn', 'mcp.app_only_refused', { tool: name, runId })
      return says(`Only the person, in the course card or in Syntax, can do "${name}".`, true)
    }
    // The card's own tools are the person's hand, not the AI's.
    const by = appOnly(name) ? 'person' : 'ai'
    if (by === 'ai') connection.seen('called')

    const args: Record<string, any> = { ...params.arguments }
    if (name === 'undo_run') args.runId ??= runId
    if (name === 'person_edit') args.summary ||= `Edited in the card in ${connection.aiName}`

    let done: Answered
    let before: Answered | undefined
    try {
      if (name === 'edit_course' && session.drawsCards) before = await connection.act('read_course', { courseId: args.courseId }, 'ai', runId)
      done = await connection.act(name, args, by, runId)
    } catch (error) {
      log('error', 'mcp.tool_failed', { tool: name, runId, error: error instanceof Error ? error.stack : String(error) })
      done = { ok: false, status: 500, error: 'Something went wrong in Syntax, and it was logged. Nothing was changed. Try the same call once more.' }
    }

    const tellsCard = TELLS_CARD.has(name) || (name === 'read_course' && session.drawsCards)
    const card = tellsCard
      ? await cardFor(connection, { name, args, answer: done.ok ? done.answer : null, ...(done.ok ? {} : { refused: done }), ...(before?.ok ? { before: (before.answer as unknown as Read).course } : {}), runId, site, startedAt })
        .catch(error => void log('error', 'mcp.card_failed', { tool: name, runId, error: String(error) }))
      : undefined

    let result: CallToolResult
    if (done.ok) {
      result = says(answerText(name, name === 'read_outline' ? { open: courseLink(site, args.courseId), ...done.answer } : done.answer, card ?? undefined))
      if (name === 'undo_run') result.structuredContent = { runId, undone: done.answer.undone, kept: done.answer.kept }
      else if (card?.courseId) result.structuredContent = answerData(name, card, runId)
    } else {
      const own = name === 'undo_run' && done.status === 403 ? `\nYour current session runId is "${runId}".` : ''
      result = says(refusalText(done) + own, true)
    }
    log(done.ok ? 'info' : 'warn', 'mcp.tool', {
      tool: name, by, runId, ms: Date.now() - startedAt, bytes: (result.content[0] as { text: string }).text.length,
      ...(done.ok ? {} : { refused: done.code ?? codeOf(done.status), why: done.problems?.map(p => p.at).slice(0, 5) }),
    })
    return card ? { ...result, _meta: { syntax: card } } : result
  })
  return server
}
