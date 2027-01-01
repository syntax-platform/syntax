// Which AI app is calling. What an app is told of its own stands in guidance/providers, one file for each; everything
// else, the tools and what they say included, is the same everywhere.
import { PROVIDERS } from './guidance.ts'

export type AppName = 'chatgpt' | 'claude' | 'gemini' | 'grok'
/** The names the apps give themselves, whole, so a command line of the same maker is not taken for its app. Each gives
 *  one when it connects and one when it signs in (Claude, ChatGPT, Google): Gemini's web app connects as "mcp". What Grok
 *  calls itself has not been seen yet. */
const CALLED: Record<AppName, RegExp> = {
  chatgpt: /^(?:chatgpt|openai-mcp)\b/i,
  claude: /^(?:claude|claude-ai|claudeai|anthropic\/claudeai)$/i,
  gemini: /^(?:gemini|google)$/i,
  grok: /^grok$/i,
}
export const APP_NAMES = Object.keys(CALLED) as AppName[]
export const appCalled = (...names: unknown[]): AppName | null =>
  names.map(name => typeof name === 'string' && APP_NAMES.find(app => CALLED[app].test(name.trim()))).find(Boolean) || null

/** ChatGPT's AI reads the words and the data of an answer, so there the data does not repeat the words.
 *  https://developers.openai.com/apps-sdk/reference, read on 24 December 2026. */
export const readsBoth = (app: AppName | null | undefined) => app === 'chatgpt'

/** ChatGPT may call a tool without the session it was given, and what it adds to each call says that it is ChatGPT:
 *  https://community.openai.com/t/1380087, https://developers.openai.com/apps-sdk/reference */
export const callsFromChatGPT = (body: unknown) =>
  Object.keys((body as { params?: { _meta?: object } } | undefined)?.params?._meta ?? {}).some(key => key.startsWith('openai/'))

/** This app's bullets, for the first answer about a plan in a chat. A plan that was sent comes after that one. */
export const bulletsFor = (app: AppName | null | undefined, args: Record<string, any>): string | undefined =>
  app && !args.lessons?.length ? `## For You\n\n${PROVIDERS[app]}` : undefined
