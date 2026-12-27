// What Syntax says differently in one AI app: a short file for each, in apps/. What a file does not say, and an app that
// has no file, gets the shared core. The tools, their names and what they take are the same everywhere.
import { readFileSync } from 'node:fs'

export const APP_NAMES = ['chatgpt', 'claude', 'gemini'] as const
export type AppName = (typeof APP_NAMES)[number]
/** The names the apps give themselves, whole, so a command line of the same maker is not taken for its app. Each gives
 *  one when it connects and one when it signs in (Claude, ChatGPT, Google): Gemini's web app connects as "mcp". */
const CALLED: Record<AppName, RegExp> = {
  chatgpt: /^(?:chatgpt|openai-mcp)\b/i,
  claude: /^(?:claude|claude-ai|claudeai|anthropic\/claudeai)$/i,
  gemini: /^(?:gemini|google)$/i,
}
export const appCalled = (...names: unknown[]): AppName | null =>
  names.map(name => typeof name === 'string' && APP_NAMES.find(app => CALLED[app].test(name.trim()))).find(Boolean) || null

export interface AppWords {
  instructions?: string
  /** A tool's description, by its name. */
  tools: Record<string, string>
  /** Its AI reads the words and the data of an answer, so the data does not repeat the words. */
  readsBoth: boolean
  /** Added to the answer of plan_course that says how the subject is taught. */
  withTeaching?: string
  /** Each skill handed out in an answer brings its Bad and good examples, not only its first part. */
  examples: boolean
}

function wordsFor(app: AppName): AppWords {
  const text = readFileSync(new URL(`../apps/${app}.md`, import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
  const under = (heading: string) => text.split(/^## /m).find(part => part.startsWith(`${heading}\n`))?.slice(heading.length).trim()
  return {
    instructions: under('Instructions'),
    tools: Object.fromEntries([...(under('Tools') ?? '').matchAll(/^- (\w+): (.+)$/gm)].map(([, name, words]) => [name!, words!])),
    // https://developers.openai.com/apps-sdk/reference, read on 24 December 2026.
    readsBoth: app === 'chatgpt',
    withTeaching: under('With the teaching'),
    examples: /bad and good/i.test(under('Skills') ?? ''),
  }
}
export const APPS = Object.fromEntries(APP_NAMES.map(app => [app, wordsFor(app)])) as Record<AppName, AppWords>

/** ChatGPT may call a tool without the session it was given, and what it adds to each call says that it is ChatGPT:
 *  https://community.openai.com/t/1380087, https://developers.openai.com/apps-sdk/reference */
export const callsFromChatGPT = (body: unknown) =>
  Object.keys((body as { params?: { _meta?: object } } | undefined)?.params?._meta ?? {}).some(key => key.startsWith('openai/'))

/** What this app adds to an answer of plan_course that says how to plan. A question for the person gets nothing, and nor
 *  does a plan that is saved or goes on: those answer with their course. */
export function addedToPlan(app: AppWords | undefined, args: Record<string, any>, answer: Record<string, any>): string | undefined {
  const asks = !args.courseId && !args.lessons?.length && (args.request === 'open' || args.request === 'school')
  return asks || answer.courseId ? undefined : app?.withTeaching
}
