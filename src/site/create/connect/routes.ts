// How a person connects each AI to Syntax, once: they add Syntax's link in their AI, sign in, and after
// that they only ask. The steps use each company's own button names, read from its own help pages on
// 2026-12-12 (help.openai.com 12584461, support.google.com 17209137, claude.com/docs/connectors).
import { serverUrl } from '../../core/server'
import type { AiName } from '../contract'

export interface ConnectRoute {
  /** Where Open goes: the page in that AI where the link is added. */
  openHref: string
  /** Who that company lets do this, in a few words, so nobody finds out at the last step. */
  who: string
  add: string
  signIn: string
  ask: string
  /** The same rule in full. */
  rules: string
}

export const CONNECT_ROUTES: Record<AiName, ConnectRoute> = {
  chatgpt: {
    openHref: 'https://chatgpt.com/plugins',
    who: 'Business, Enterprise, or Edu accounts',
    add: 'Press the plus, then Add custom MCP server. Name it Syntax, paste the link and press Create as a plugin.',
    signIn: 'Use your Syntax account when ChatGPT asks.',
    ask: 'In a new chat, type @ and choose Syntax. Then say what you want to learn.',
    rules:
      'Adding a server by address is documented only for Business, Enterprise, and Edu accounts on a computer. Personal ChatGPT accounts cannot add it yet.',
  },
  gemini: {
    openHref: 'https://gemini.google.com/apps',
    who: '18 and over, in the US (text only)',
    add: 'Under Custom apps, press Add a custom app. Paste the link and press Next.',
    signIn: 'Use your Syntax account when Gemini asks.',
    ask: 'In a chat, type @ and choose Syntax. Then say what you want to learn.',
    rules:
      'Set it up on a computer with a US personal Google account and History on. Gemini does not show interactive course cards in chat, so open your courses in Syntax Create.',
  },
  claude: {
    openHref: 'https://claude.ai/customize/connectors',
    who: 'Recommended · Free and paid accounts',
    add: 'Press Add to Claude. Syntax is already filled in, so press Add.',
    signIn: 'Press Connect, then use your Syntax account.',
    ask: 'In a chat, press the plus and turn Syntax on. Then say what you want to learn.',
    rules: 'Works on web, desktop, and phone, including interactive course cards. A free Claude account can hold one custom connector.',
  },
}

/** Claude's add-a-connector page with Syntax's name and MCP address filled in. */
export function claudeConnectHref(link: string): string {
  const base = CONNECT_ROUTES.claude.openHref
  const params = new URLSearchParams({
    modal: 'add-custom-connector',
    connectorName: 'Syntax',
    connectorUrl: link,
  })
  return `${base}?${params.toString()}`
}

/**
 * Syntax's MCP address, the one link a person adds in their AI. It is always the course server's `/mcp`: the server
 * this build talks to, or this site's own address when the server is served beside it, as on the public build and in
 * Dev, where the dev server passes `/mcp` on to the course server. Show Address and Copy MCP URL both use it.
 */
export function mcpAddress(): string {
  return `${serverUrl() ?? window.location.origin}/mcp`
}
