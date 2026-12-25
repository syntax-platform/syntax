// How a person connects each AI to Syntax, once: they add Syntax's link in their AI, sign in, and after
// that they only ask. The steps use each company's own button names, read from its own help pages on
// 2026-12-12 (help.openai.com 12584461, support.google.com 17209137, claude.com/docs/connectors). Claude's age rule is
// support.claude.com 13117299 and 15171100, read on 2026-12-25.
import { serverUrl } from '../../core/server'
import { aiChoice } from '../ai'
import type { ConnectAi } from '../createPlace'

export interface ConnectRoute {
  label: string
  mark: string
  /** Where Open goes: the page in that AI where the link is added. Claude Code has none, it is told in a terminal. */
  openHref?: string
  /** Who that company lets do this, in a few words, so nobody finds out at the last step. */
  who: string
  add: string
  signIn: string
  ask: string
  /** The same rule in full. */
  rules: string
  /** The rule keeps some people out, so it is read before the steps and not after them. */
  first?: boolean
}

export const CONNECT_ROUTES: Record<ConnectAi, ConnectRoute> = {
  chatgpt: {
    label: 'ChatGPT',
    mark: aiChoice('chatgpt').mark,
    openHref: 'https://chatgpt.com/plugins',
    who: 'Business, Enterprise, or Edu accounts',
    add: 'Press the plus, then Add custom MCP server. Name it Syntax, paste the link and press Create as a plugin.',
    signIn: 'Use your Syntax account when ChatGPT asks.',
    ask: 'In a new chat, type @ and choose Syntax. Then say what you want to learn.',
    rules:
      'Adding a server by address is documented only for Business, Enterprise, and Edu accounts on a computer. Personal ChatGPT accounts cannot add it yet.',
    first: true,
  },
  gemini: {
    label: 'Gemini',
    mark: aiChoice('gemini').mark,
    openHref: 'https://gemini.google.com/apps',
    who: '18 and over, in the US (text only)',
    add: 'Under Custom apps, press Add a custom app. Paste the link and press Next.',
    signIn: 'Use your Syntax account when Gemini asks.',
    ask: 'In a chat, type @ and choose Syntax. Then say what you want to learn.',
    rules:
      "Set it up on a computer with a US personal Google account and History on. Gemini doesn't show course cards in chat yet, so open your courses in Syntax Create.",
    first: true,
  },
  claude: {
    label: 'Claude',
    mark: aiChoice('claude').mark,
    openHref: 'https://claude.ai/customize/connectors',
    who: 'Recommended · 18 and over, free or paid',
    add: 'Press Add to Claude. Syntax is already filled in, so press Add.',
    signIn: 'Press Connect, then use your Syntax account.',
    ask: 'In a chat, press the plus and turn Syntax on. Then say what you want to learn.',
    rules:
      'Claude is only for people 18 and over. If it thinks an account belongs to someone younger, it locks it and asks for proof of age. Anyone can still play courses here in Syntax. A free Claude account can hold one custom connector.',
    first: true,
  },
  'claude-code': {
    label: 'Claude Code',
    mark: aiChoice('claude').mark,
    who: 'In your terminal',
    add: 'Run this in your terminal.',
    signIn: 'Run claude mcp login syntax, and use your Syntax account in the window that opens.',
    ask: 'Start claude and say what you want to learn.',
    rules: 'Claude is only for people 18 and over. Works in every folder on this computer. Courses open in Syntax, since a terminal cannot show a lesson.',
  },
}

/** Claude's add-a-connector page with Syntax's name and MCP address filled in. */
export function claudeConnectHref(link: string, name = 'Syntax'): string {
  const base = CONNECT_ROUTES.claude.openHref!
  const params = new URLSearchParams({
    modal: 'add-custom-connector',
    connectorName: name,
    connectorUrl: link,
  })
  return `${base}?${params.toString()}`
}

export const claudeCodeCommand = (link: string, name = 'syntax') => `claude mcp add --transport http --scope user ${name} ${link}`

/**
 * Syntax's MCP address, the one link a person adds in their AI. It is always the course server's `/mcp`: the server
 * this build talks to, or this site's own address when the server is served beside it, as on the public build and in
 * Dev, where the dev server passes `/mcp` on to the course server. Show Address and Copy MCP URL both use it.
 */
export function mcpAddress(): string {
  return `${serverUrl() ?? window.location.origin}/mcp`
}
