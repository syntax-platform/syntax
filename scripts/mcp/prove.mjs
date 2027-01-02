// Proves an MCP and a course server work together: starts both, signs a made-up person in the real way, and has a
// real MCP client make, change and undo a small course.
//   node scripts/mcp/prove.mjs <mcp folder> <course server folder>
// Both folders must be installed. Everything is on this computer and thrown away after.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash, createSign, generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const [mcpDir, serverDir] = process.argv.slice(2).map(dir => path.resolve(dir))
if (!mcpDir || !serverDir) throw new Error('Say the MCP folder and the course server folder.')

const from = createRequire(path.join(mcpDir, 'package.json'))
const load = async name => import(pathToFileURL(from.resolve(name)).href)
const { Client } = await load('@modelcontextprotocol/sdk/client/index.js')
const { StdioClientTransport } = await load('@modelcontextprotocol/sdk/client/stdio.js')
const { StreamableHTTPClientTransport } = await load('@modelcontextprotocol/sdk/client/streamableHttp.js')

const freePort = () => new Promise((resolve, reject) => {
  const probe = createServer().once('error', reject)
  probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)) })
})
const running = []
async function start(cwd, file, env, health) {
  let said = ''
  const child = spawn(process.execPath, [file], { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  running.push(child)
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { said = (said + data).slice(-4000) })
  for (let tries = 0; tries < 150; tries++) {
    if (child.exitCode !== null) break
    if (await fetch(health).then(res => res.ok, () => false)) return () => said
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error(`${path.join(cwd, file)} did not start:\n${said}`)
}

/** The command form: it asks the person in their browser once, then keeps the sign-in. */
async function proveCommand(command, courseId, base, site, person, post) {
  const env = { PATH: '', HOME: data, XDG_CONFIG_HOME: data, SYNTAX_SERVER: base, SYNTAX_SITE: site } // no PATH: no browser opens
  const run = async () => {
    const transport = new StdioClientTransport({ command: process.execPath, args: [command], cwd: mcpDir, env, stderr: 'pipe' })
    const client = new Client({ name: 'prove', version: '1.0.0' })
    let said = ''
    const asked = new Promise(resolve => transport.stderr.on('data', part => {
      said += part
      const link = /Connect to Syntax here: (\S+)\n/.exec(said)
      if (link) resolve(new URL(link[1]))
    }))
    await client.connect(transport)
    return { client, asked, outline: () => client.callTool({ name: 'read_outline', arguments: { courseId } }) }
  }
  const first = await run()
  const answer = first.outline()
  const { redirect } = await post('/api/connect', { ...Object.fromEntries((await first.asked).searchParams), allow: true }, { authorization: `Bearer ${person}` })
  assert.match(await (await fetch(redirect)).text(), /Connected/)
  assert.match((await answer).content[0].text, /the-cut/)
  await first.client.close()
  const again = await run()
  assert.match((await again.outline()).content[0].text, /the-cut/)
  await again.client.close()
}

const data = mkdtempSync(path.join(tmpdir(), 'syntax-prove-'))
let serverLog = () => ''
try {
  const [serverPort, mcpPort] = [await freePort(), await freePort()]
  const site = 'http://localhost:5189'
  const base = `http://127.0.0.1:${serverPort}`
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  serverLog = await start(serverDir, 'src/main.ts', {
    PORT: String(serverPort), HOST: '127.0.0.1', DATABASE_URL: path.join(data, 'pg'), SYNTAX_SERVER_URL: base, SYNTAX_SITE_URL: site,
    SYNTAX_ORIGINS: site, CLERK_JWT_KEY: publicKey.export({ type: 'spki', format: 'pem' }), CLERK_SECRET_KEY: '',
  }, `${base}/health`)
  const main = ['src/main.ts', 'dist/main.js'].find(file => existsSync(path.join(mcpDir, file)))
  if (main) await start(mcpDir, main, { PORT: String(mcpPort), SYNTAX_SERVER: base, SYNTAX_SITE: site }, `http://127.0.0.1:${mcpPort}/health`)
  const mcpUrl = main ? `http://localhost:${mcpPort}/mcp` : `${base}/mcp`

  // Refused until signed in, and told where: the way every AI app finds the sign-in.
  const refused = await fetch(mcpUrl, { method: 'POST', body: '{}' })
  assert.equal(refused.status, 401)
  const found = await (await fetch(/resource_metadata="([^"]+)"/.exec(refused.headers.get('www-authenticate'))[1])).json()
  assert.deepEqual(found.authorization_servers, [base])

  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT', kid: 'prove', cat: 'cl_B7d4PD111AAA' })}.${b64({ sub: 'user_prove', sid: 'sess_prove', azp: site, iss: 'https://prove.local', iat: now - 5, nbf: now - 5, exp: now + 300, jti: randomUUID() })}`
  const person = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(privateKey).toString('base64url')}`
  const post = async (where, body, headers = {}) => (await fetch(base + where, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json()
  const redirect = 'http://localhost:3999/callback'
  const app = await post('/oauth/register', { client_name: 'Prove', redirect_uris: [redirect] })
  const verifier = randomBytes(32).toString('base64url')
  const allowed = await post('/api/connect', {
    client_id: app.client_id, redirect_uri: redirect, response_type: 'code', state: 'x', allow: true, code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }, { authorization: `Bearer ${person}` })
  const tokens = await (await fetch(`${base}/oauth/token`, { method: 'POST', body: new URLSearchParams({
    grant_type: 'authorization_code', code: new URL(allowed.redirect).searchParams.get('code'), code_verifier: verifier, client_id: app.client_id, redirect_uri: redirect,
  }) })).json()

  const client = new Client({ name: 'prove', version: '1.0.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL(mcpUrl), { requestInit: { headers: { authorization: `Bearer ${tokens.access_token}` } } }))
  const use = async (name, args = {}, fails = false) => {
    const result = await client.callTool({ name, arguments: args })
    assert.equal(!!result.isError, fails, `${name}: ${result.content[0].text}`)
    return result
  }
  const { tools } = await client.listTools()
  await use('list_lesson_types')
  assert.match((await use('read_lesson_types', { types: 'choose-one, put-in-order' })).content[0].text, /put-in-order/)
  const question = (id, prompt) => ({ id, kind: 'choose-one', input: {
    prompt, answer: 'nine', why: 'The cut drops everything after the point.',
    choices: [{ id: 'nine', label: '9' }, { id: 'ten', label: '10', hint: 'That rounds up. A cut never rounds.' }],
  } })
  const made = (await use('create_course', { asked: 'A small course to prove this works.', course: {
    id: 'cutting-numbers', name: 'Cutting Numbers', subject: 'Computing', lessons: [{ id: 'the-cut', name: 'The Cut', pages: [question('first', 'What does `(int) 9.78` give?')] }],
  } })).structuredContent
  await use('edit_course', { courseId: made.courseId, baseVersion: 1, summary: 'Add a lesson', ops: [
    { op: 'lesson.add', args: { id: 'more-cuts', name: 'More Cuts', pages: [question('second', 'What does `(int) 9.2` give?'), question('third', 'What does `(int) 9.99` give?')] } },
  ] })
  const outline = JSON.parse((await use('read_outline', { courseId: made.courseId })).content[0].text)
  assert.deepEqual(outline.lessons.map(lesson => lesson.pages.length), [1, 2])
  assert.match((await use('read_lesson', { courseId: made.courseId, lessonId: 'more-cuts' })).content[0].text, /9\.99/)
  assert.match((await use('edit_course', { courseId: made.courseId, ops: [{ op: 'page.remove', args: { lessonId: 'more-cuts', pageId: 'nothing' } }] }, true)).content[0].text, /nothing/)
  await use('publish_course', { courseId: made.courseId }, true)
  await use('undo', { courseId: made.courseId })
  assert.equal(JSON.parse((await use('read_outline', { courseId: made.courseId })).content[0].text).lessons.length, 1)
  // Newer MCPs plan first: the key to plan with comes only with how the subject is taught.
  const plans = tools.some(tool => tool.name === 'plan_course')
  if (plans) {
    const about = { subject: 'maths', topic: 'rounding', learner: 'a ten year old' }
    // Then the person is asked what they know and how long it should be, before anything is taught.
    if (tools.find(tool => tool.name === 'plan_course').inputSchema.properties.length) {
      assert.match((await use('plan_course', about)).content[0].text, /How long should it be\?/)
      Object.assign(about, { experience: 'new', length: 'short' })
    }
    const [, key] = /key "([^"]+)"/.exec((await use('plan_course', about)).content[0].text)
    const plan = {
      ...about, key, name: 'Rounding to the Nearest Ten', goal: 'Round any number and say why it went that way.', description: 'Round any number, and say why it goes up or down.',
      learn: ['Which ten a number is nearer to, and what to do when it is halfway', 'Rounding to one decimal place'],
      lessons: ['Up or Down', 'One Decimal Place'].map(name => ({ name, can: 'round a number', asks: 'What happens when it is exactly halfway?', teach: 'Why does 27 go to 30? It is nearer to 30 than to 20.', trap: 'always going up', words: [] })),
    }
    const [, courseId] = /courseId:? "?([\w-]+)/.exec((await use('plan_course', plan)).content[0].text)
    assert.match((await use('write_lesson', { courseId, lessonId: 'up-or-down', pages: [question('one', 'What does `(int) 9.2` give?')] }, true)).content[0].text, /only the pages that change/)
  }
  await client.close()
  // An MCP from before 1.2 brings the command with it; since then it is syntax-platform/syntax-cli.
  const command = main?.replace('main', 'stdio')
  if (command && existsSync(path.join(mcpDir, command))) await proveCommand(command, made.courseId, base, site, person, post)
  console.log(`Proven: ${tools.length} tools; a course made, read, changed, refused and undone${plans ? ', and one planned,' : ''} through ${main ? 'the MCP by itself' : "the course server's own MCP"}.`)
} catch (error) {
  console.error(serverLog())
  throw error
} finally {
  for (const child of running) child.kill()
  rmSync(data, { recursive: true, force: true })
}
