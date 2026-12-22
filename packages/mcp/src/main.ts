// `npm start`: the MCP by itself at http://localhost:8790/mcp, speaking to a Syntax course server over HTTP.
import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { CONTRACT } from '@syntax-platform/course/actions'
import { createMcp } from './http.ts'
import { signInWith } from './remote.ts'
import { cardHtml, log, settings } from './settings.ts'

const { server, site, port } = settings()
const self = (process.env.SYNTAX_MCP_URL || `http://localhost:${port}`).replace(/\/+$/, '')
const DISCOVERY = '/.well-known/oauth-protected-resource/mcp'

const mcp = createMcp({
  site, cardHtml, log,
  signInAt: self + DISCOVERY,
  origins: [self],
  signIn: bearer => signInWith({ server, site }, bearer),
})

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === '/mcp') return mcp(request)
  // An AI app reads this to learn that people sign in at Syntax, never here.
  if (pathname === DISCOVERY) return Response.json({ resource: `${self}/mcp`, authorization_servers: [server], bearer_methods_supported: ['header'] })
  if (pathname === '/health') return Response.json({ ok: true, contract: CONTRACT, server })
  return Response.json({ code: 'not_found', error: 'The MCP is at /mcp.' }, { status: 404 })
}

const MOST = 8 * 1024 * 1024

createServer(async (req, res) => {
  try {
    const parts: Buffer[] = []
    let size = 0
    for await (const part of req as AsyncIterable<Buffer>) {
      if ((size += part.length) > MOST) return void res.writeHead(413).end()
      parts.push(part)
    }
    const response = await answer(new Request(self + (req.url ?? '/'), {
      method: req.method!,
      headers: Object.entries(req.headers).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]])),
      ...(parts.length ? { body: Buffer.concat(parts) } : {}),
    }))
    res.writeHead(response.status, Object.fromEntries(response.headers))
    if (response.body) Readable.fromWeb(response.body as import('node:stream/web').ReadableStream).pipe(res)
    else res.end()
  } catch (error) {
    log('error', 'mcp.failed', { error: error instanceof Error ? error.stack : String(error) })
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
}).listen(port, process.env.HOST || '127.0.0.1', () => process.stdout.write(`Syntax's MCP is at ${self}/mcp and speaks to ${server}\n`))
