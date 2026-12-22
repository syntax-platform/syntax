import { randomUUID } from 'node:crypto'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { SyntaxApiClient } from './api-client.js'
import type { CardHtmlOptions } from './card-html.js'
import { createSyntaxMcpServer } from './mcp-server.js'

export interface McpStdioOptions extends CardHtmlOptions {
  /** Base URL of the core Syntax course server (SYNTAX_API_URL). */
  apiUrl: string
  /** OAuth access token or Clerk session token (SYNTAX_TOKEN). */
  token?: string
  /** Public URL of the Syntax web app (SYNTAX_SITE_URL). */
  siteUrl?: string
  /** AI client display name override. */
  aiName?: string
  /** Optional custom fetch implementation. */
  fetchImpl?: typeof fetch
}

export async function startStdioMcpServer(options: McpStdioOptions) {
  const apiUrl = options.apiUrl.replace(/\/+$/, '')
  const siteUrl = (options.siteUrl ?? 'https://app.syntax1.one').replace(/\/+$/, '')
  const runId = `mcp_${randomUUID().replace(/-/g, '').slice(0, 32)}`
  const apiClient = new SyntaxApiClient({ apiUrl, fetchImpl: options.fetchImpl })

  const server = createSyntaxMcpServer({
    apiClient,
    siteUrl,
    runId,
    aiName: options.aiName,
    appHtmlText: options.appHtmlText,
    appHtmlPath: options.appHtmlPath,
    appHtmlUrl: options.appHtmlUrl,
    fetchImpl: options.fetchImpl,
    getToken: () => options.token,
  })

  const transport = new StdioServerTransport()
  await server.connect(transport)
  return { server, transport, runId }
}
