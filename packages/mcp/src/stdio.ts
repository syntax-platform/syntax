// `node src/stdio.ts`: the MCP as a command, for AI apps on this computer that start one themselves. The first
// time, it opens Syntax in the browser to ask the person; their sign-in is then kept in a file only they can read.
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { auth, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import type { Connection } from './connection.ts'
import { remoteConnection, signInWith } from './remote.ts'
import { newSession } from './session.ts'
import { cardHtml, log, settings } from './settings.ts'
import { toolServer } from './tools.ts'

const { server, site } = settings()
const file = path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), '.config'), 'syntax-mcp', `${new URL(server).host.replace(':', '-')}.json`)

type Kept = { client?: OAuthClientInformationMixed; tokens?: OAuthTokens }
let kept: Kept = await readFile(file, 'utf8').then(text => JSON.parse(text) as Kept, () => ({}))
const keep = async (more: Kept) => {
  kept = { ...kept, ...more }
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  await writeFile(file, JSON.stringify(kept), { mode: 0o600 })
}

function openBrowser(url: string) {
  process.stderr.write(`Connect to Syntax here: ${url}\n`)
  const [command, ...args] = process.platform === 'darwin' ? ['open', url]
    : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : ['xdg-open', url]
  execFile(command!, args, () => undefined)
}

/** Refreshes the sign-in, or asks the person in their browser and waits for the answer. */
async function signIn(): Promise<void> {
  const state = randomBytes(16).toString('hex')
  let verifier = ''
  const waiting = createServer()
  await new Promise<void>(resolve => waiting.listen(0, '127.0.0.1', resolve))
  const redirectUrl = `http://127.0.0.1:${(waiting.address() as AddressInfo).port}/callback`
  const code = new Promise<string>((resolve, reject) => {
    waiting.on('request', (req, res) => {
      const query = new URL(req.url ?? '/', redirectUrl).searchParams
      if (query.get('state') !== state) return void res.writeHead(404).end()
      const given = query.get('code')
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(given ? 'Connected. You can go back to your AI.' : 'Not connected. Ask your AI again to try once more.')
      if (given) resolve(given)
      else reject(new Error('The person did not connect Syntax.'))
    })
    setTimeout(() => reject(new Error('Nobody answered in the browser within 5 minutes.')), 5 * 60_000).unref()
  })
  code.catch(() => undefined)
  // The address of the answer changes each time, so an app that must ask again registers again.
  let registered = kept.client
  const provider: OAuthClientProvider = {
    redirectUrl,
    clientMetadata: { client_name: 'Syntax MCP', redirect_uris: [redirectUrl], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] },
    state: () => state,
    clientInformation: () => registered,
    saveClientInformation: client => { registered = client; return keep({ client }) },
    tokens: () => kept.tokens,
    saveTokens: tokens => keep({ tokens }),
    redirectToAuthorization: url => openBrowser(url.toString()),
    saveCodeVerifier: value => { verifier = value },
    codeVerifier: () => verifier,
    invalidateCredentials: async () => { registered = undefined; await keep({ client: undefined, tokens: undefined }) },
  }
  try {
    if (!kept.tokens) registered = undefined
    if (await auth(provider, { serverUrl: `${server}/mcp` }) === 'AUTHORIZED') return
    await auth(provider, { serverUrl: `${server}/mcp`, authorizationCode: await code })
  } finally {
    waiting.close()
  }
}

let signing: Promise<void> | null = null
/** An AI app gives up on a call after about a minute. The browser page stays good after that, and the next call finds the answer. */
const WAIT = 40_000
const soon = () => new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Still waiting for the person.')), WAIT).unref())
const signInOnce = () => (signing ??= signIn().finally(() => { signing = null }))

/** The connection, signed in when it is first used, and again when its hour is up. */
const connection: Connection = {
  id: 'remote',
  aiName: 'Your AI',
  seen() {},
  async act(name, input, by, runId) {
    try {
      if (!kept.tokens || !(await signInWith({ server, site }, kept.tokens.access_token)).ok) await Promise.race([signInOnce(), soon()])
    } catch (error) {
      log('warn', 'mcp.not_connected', { reason: String(error) })
      return { ok: false, status: 401, code: 'not_signed_in', error: 'Syntax is not connected yet.', next: 'Tell the person a Syntax page opened in their browser. When they have pressed Continue there, send this again.' }
    }
    return remoteConnection({ server, site }, kept.tokens!.access_token).act(name, input, by, runId)
  },
}

const session = newSession(false)
const mcp = toolServer(session, connection, { site, cardHtml, log })
// Here one process is one conversation, so what the app can draw is known once it has said hello.
mcp.oninitialized = () => {
  session.drawsCards = !!(mcp.getClientCapabilities() as { extensions?: Record<string, unknown> } | undefined)?.extensions?.['io.modelcontextprotocol/ui']
}
await mcp.connect(new StdioServerTransport())
