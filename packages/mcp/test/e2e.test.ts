import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, it } from 'node:test'
import { serve } from '@hono/node-server'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import {
  ACTIONS,
  MCP_APP_MIME_TYPE,
  MCP_APP_RESOURCE_URI,
  type CourseJobSnapshot,
} from '@syntax-platform/course/actions'
import { SyntaxApiClient } from '../dist/api-client.js'
import { createMcpHttpApp } from '../dist/http.js'
import { createSyntaxMcpServer } from '../dist/mcp-server.js'
import { setupHttp } from '../../../server/test/helpers.ts'

let core: Awaited<ReturnType<typeof setupHttp>>
let mcpServer: Server
let mcpBase = ''

const TEST_CARD_HTML = '<!doctype html><html><body><div id="syntax-card">Test Course Window</div></body></html>'

before(async () => {
  // Start the core Syntax server with MCP explicitly DISABLED (false).
  core = await setupHttp(undefined, false)

  const mcpApp = createMcpHttpApp({
    apiUrl: core.base,
    siteUrl: 'http://localhost:5189',
    origins: ['http://localhost:5189'],
    appHtmlText: TEST_CARD_HTML,
    get publicUrl() {
      return mcpBase
    },
  })

  mcpServer = await new Promise<Server>(resolve => {
    const s = serve({ fetch: mcpApp.fetch, port: 0, hostname: '127.0.0.1' }, () => resolve(s as Server)) as Server
  })
  const port = (mcpServer.address() as AddressInfo).port
  mcpBase = `http://127.0.0.1:${port}`
})

after(async () => {
  await new Promise<void>(resolve => mcpServer.close(() => resolve()))
  await core.close()
})

it('has zero database, drizzle, or server imports in packages/mcp', async () => {
  const pkgJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  const deps = Object.keys(pkgJson.dependencies ?? {})
  for (const forbidden of ['pg', '@electric-sql/pglite', 'drizzle-orm', '@syntax-platform/server']) {
    assert.equal(deps.includes(forbidden), false, `packages/mcp must not depend on ${forbidden}`)
  }

  const srcDir = new URL('../src/', import.meta.url)
  const files = (await readdir(srcDir)).filter(f => f.endsWith('.ts'))
  for (const file of files) {
    const code = await readFile(new URL(file, srcDir), 'utf8')
    assert.doesNotMatch(
      code,
      /from ['"](pg|@electric-sql\/pglite|drizzle-orm|(?:\.\.\/)+server\/)/,
      `${file} must not import DB or server modules`,
    )
  }
})

it('confirms core server has /mcp disabled while standalone MCP forwards over HTTP end-to-end', async () => {
  // 1. Core server has MCP disabled: /mcp returns 404.
  const disabledRes = await fetch(`${core.base}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  })
  assert.equal(disabledRes.status, 404, 'core server should not mount /mcp when mcpOptions=false')

  // 2. Standalone MCP requires OAuth bearer auth and advertises core server as authorization server.
  const unauth = await fetch(`${mcpBase}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  })
  assert.equal(unauth.status, 401)
  assert.match(unauth.headers.get('www-authenticate') ?? '', /oauth-protected-resource/)

  const meta = (await (await fetch(`${mcpBase}/.well-known/oauth-protected-resource/mcp`)).json()) as {
    authorization_servers: string[]
  }
  assert.deepEqual(meta.authorization_servers, [core.base])

  // 3. Connect two separate OAuth accounts to core server.
  const annAi = await core.connect('user_decoupled_ann', 'Claude')
  const bobAi = await core.connect('user_decoupled_bob', 'ChatGPT')

  const transport = new StreamableHTTPClientTransport(new URL(`${mcpBase}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${annAi.tokens.access_token}` } },
  })
  const client = new Client({ name: 'decoupled-e2e-client', version: '0.1.0' })
  await client.connect(transport)

  try {
    // 4. Tools match non-appOnly, non-httpOnly ACTIONS.
    const listed = await client.listTools()
    const expectedTools = Object.keys(ACTIONS)
      .filter(name => !('appOnly' in ACTIONS[name as keyof typeof ACTIONS]) && !('httpOnly' in ACTIONS[name as keyof typeof ACTIONS]))
      .sort()
    assert.deepEqual(listed.tools.map(t => t.name).sort(), expectedTools)

    // 5. Reads ui://syntax/course-window-1.html from standalone MCP.
    const resources = await client.listResources()
    assert.equal(resources.resources[0]?.uri, MCP_APP_RESOURCE_URI)
    assert.equal(resources.resources[0]?.mimeType, MCP_APP_MIME_TYPE)
    const htmlRes = await client.readResource({ uri: MCP_APP_RESOURCE_URI })
    assert.equal((htmlRes.contents[0] as { text: string }).text, TEST_CARD_HTML)

    // 6. Creates a course via standalone MCP -> forwarded over HTTP to core server.
    const createRes = await client.callTool({
      name: 'create_course',
      arguments: {
        course: {
          id: 'decoupled-course',
          name: 'Decoupled MCP Course',
          lessons: [
            {
              id: 'l1',
              name: 'Lesson One',
              pages: [
                { id: 'p1', kind: 'text', input: { body: 'Welcome to decoupled MCP.' } },
                {
                  id: 'p2',
                  kind: 'choose-one',
                  task: 'Pick the right answer.',
                  input: {
                    prompt: 'What is 2 + 2?',
                    choices: [
                      { id: 'a', label: '3', hint: 'Too low.' },
                      { id: 'b', label: '4' },
                    ],
                    answer: 'b',
                    why: '2 + 2 equals 4.',
                  },
                },
              ],
            },
          ],
        },
      },
    })
    assert.notEqual(createRes.isError, true, String((createRes.content as { text: string }[])[0]?.text))
    const created = createRes.structuredContent as { courseId: string; version: number; runId: string }
    assert.equal(created.version, 1)
    assert.match(created.runId, /^mcp_/)

    const createSnap = (createRes._meta as { syntax?: CourseJobSnapshot })?.syntax
    assert.ok(createSnap, 'create_course must return _meta.syntax')
    assert.equal(createSnap.courseId, created.courseId)
    assert.equal(createSnap.courseName, 'Decoupled MCP Course')
    assert.equal(createSnap.version, 1)
    assert.equal(createSnap.outline?.lessons.length, 1)
    assert.equal(createSnap.pages?.length, 2)

    // 7. Edits the course via standalone MCP -> forwarded over HTTP to core server.
    const editRes = await client.callTool({
      name: 'edit_course',
      arguments: {
        courseId: created.courseId,
        baseVersion: 1,
        summary: 'Updated intro text',
        ops: [
          {
            op: 'page.set',
            args: {
              lessonId: 'l1',
              pageId: 'p1',
              input: { body: 'Updated over standalone MCP.' },
            },
          },
        ],
      },
    })
    assert.notEqual(editRes.isError, true, String((editRes.content as { text: string }[])[0]?.text))
    const edited = editRes.structuredContent as { courseId: string; version: number }
    assert.equal(edited.version, 2)
    const editSnap = (editRes._meta as { syntax?: CourseJobSnapshot })?.syntax
    assert.ok(editSnap, 'edit_course must return _meta.syntax')
    assert.equal(editSnap.version, 2)
    assert.equal(editSnap.line, 'Updated intro text')

    // Verify change landed on core server via HTTP API.
    const coreRead = await core.call('GET', `/api/courses/${created.courseId}`, 'user_decoupled_ann')
    assert.equal(coreRead.status, 200)
    assert.equal(coreRead.body.version, 2)
    assert.equal(coreRead.body.course.lessons[0].pages[0].input.body, 'Updated over standalone MCP.')

    // 8. Refuses invalid edits cleanly (stale baseVersion) and includes _meta.syntax.problems.
    const staleRes = await client.callTool({
      name: 'edit_course',
      arguments: {
        courseId: created.courseId,
        baseVersion: 1,
        ops: [
          {
            op: 'page.set',
            args: {
              lessonId: 'l1',
              pageId: 'p1',
              input: { body: 'Stale write.' },
            },
          },
        ],
      },
    })
    assert.equal(staleRes.isError, true)
    const staleSnap = (staleRes._meta as { syntax?: CourseJobSnapshot })?.syntax
    assert.ok(staleSnap?.problems?.length, 'refused edit_course should include _meta.syntax.problems')

    // 9. Rejects httpOnly tools if invoked directly.
    const httpOnlyAttempt = await client.callTool({ name: 'read_progress', arguments: {} })
    assert.equal(httpOnlyAttempt.isError, true)

    // 10. Isolates HTTP sessions by bearer token (Bob cannot reuse Ann's mcp-session-id).
    const sessionId = transport.sessionId
    assert.ok(sessionId)
    const hijack = await fetch(`${mcpBase}/mcp`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${bobAi.tokens.access_token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-session-id': sessionId,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'tools/list', params: {} }),
    })
    assert.equal(hijack.status, 404)
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await client.close().catch(() => undefined)
  }
})

it('works over stdio-style transport using SYNTAX_API_URL + token', async () => {
  const ai = await core.connect('user_decoupled_stdio', 'Cursor')
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()

  const apiClient = new SyntaxApiClient({ apiUrl: core.base })
  const server = createSyntaxMcpServer({
    apiClient,
    siteUrl: 'http://localhost:5189',
    runId: 'mcp_stdio_test_1',
    aiName: 'Cursor',
    appHtmlText: TEST_CARD_HTML,
    getToken: () => ai.tokens.access_token,
  })
  const client = new Client({ name: 'stdio-client', version: '0.1.0' })

  await server.connect(serverTransport)
  await client.connect(clientTransport)

  try {
    const res = await client.callTool({
      name: 'create_course',
      arguments: {
        course: {
          id: 'stdio-course',
          name: 'Stdio Course',
          lessons: [
            {
              id: 'l1',
              name: 'Intro',
              pages: [{ id: 'p1', kind: 'text', input: { body: 'Created over stdio.' } }],
            },
          ],
        },
      },
    })
    assert.notEqual(res.isError, true)
    const snap = (res._meta as { syntax?: CourseJobSnapshot })?.syntax
    assert.equal(snap?.aiName, 'Cursor')
    assert.equal(snap?.courseName, 'Stdio Course')
  } finally {
    await client.close().catch(() => undefined)
    await server.close().catch(() => undefined)
  }
})
