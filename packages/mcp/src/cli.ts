#!/usr/bin/env node
import { serve } from '@hono/node-server'
import { createMcpHttpApp } from './http.js'
import { startStdioMcpServer } from './stdio.js'

const env = process.env
const mode = process.argv[2] ?? env.SYNTAX_MCP_TRANSPORT ?? 'stdio'
const apiUrl = env.SYNTAX_API_URL ?? 'https://api.syntax1.one'
const siteUrl = env.SYNTAX_SITE_URL ?? 'https://app.syntax1.one'

if (mode === 'http') {
  const port = Number(env.PORT ?? 8788)
  const origins = (env.SYNTAX_ORIGINS ?? siteUrl).split(',').map(o => o.trim()).filter(Boolean)
  const app = createMcpHttpApp({
    apiUrl,
    siteUrl,
    publicUrl: env.SYNTAX_MCP_URL ?? `http://localhost:${port}`,
    origins,
    appHtmlPath: env.SYNTAX_MCP_APP_PATH,
    appHtmlUrl: env.SYNTAX_MCP_APP_URL,
  })
  serve({ fetch: app.fetch, port, ...(env.HOST ? { hostname: env.HOST } : {}) }, info => {
    console.error(`Syntax MCP listening on http://${env.HOST ?? '0.0.0.0'}:${info.port}/mcp (API: ${apiUrl})`)
  })
} else if (mode === 'stdio') {
  await startStdioMcpServer({
    apiUrl,
    siteUrl,
    token: env.SYNTAX_TOKEN,
    aiName: env.SYNTAX_AI_NAME,
    appHtmlPath: env.SYNTAX_MCP_APP_PATH,
    appHtmlUrl: env.SYNTAX_MCP_APP_URL,
  })
} else {
  console.error(`Unknown transport "${mode}". Use "stdio" or "http".`)
  process.exit(2)
}
