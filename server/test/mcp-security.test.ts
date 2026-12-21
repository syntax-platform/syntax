// P0 security & runtime regression tests:
// 1. AI OAuth connections can never see or call HTTP-only progress/account actions over /mcp (even with card capabilities).
// 2. Non-card MCP hosts with AI OAuth connections cannot invoke appOnly card tools (person_edit, allow_publish, take_back).
// 3. Direct door calls with a connection caller + forged person actor are refused with 403.
// 4. Clerk browser sessions still work for /api/progress and /api/account over HTTP.
// 5. DEFAULT_APP_HTML_PATH resolves to dist/mcp-app/course-window-1.html and serves the built bundle when present.
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { MCP_APP_RESOURCE_URI } from '@syntax-platform/course/actions'
import { runAction } from '../src/door.ts'
import { DEFAULT_APP_HTML_PATH } from '../src/mcp.ts'
import { sampleCourse, setText, setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

async function connectMcp(accessToken: string, drawsCards: boolean) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  })
  const client = new Client(
    { name: drawsCards ? 'card-host' : 'plain-host', version: '0.1.0' },
    {
      capabilities: drawsCards
        ? ({ extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } as any)
        : {},
    },
  )
  await client.connect(transport)
  return {
    client,
    close: async () => {
      await transport.terminateSession().catch(() => undefined)
      await client.close().catch(() => undefined)
    },
  }
}

it('blocks AI OAuth connections from listing or calling progress and account tools over /mcp, even on card hosts', async () => {
  const user = 'user_mcp_sec_ada'
  // Seed real progress via Clerk HTTP session first.
  const seeded = await t.call('POST', '/api/progress', user, {
    progress: {
      'local-course-1': {
        completedLessonIds: ['l1'],
        lastOpenedLessonId: 'l1',
        lastOpenedAt: 1000,
        lastPlayedAt: 1000,
        finishedAt: null,
      },
    },
    library: ['sample-orbits-and-gravity'],
    firstLessonDay: '2026-12-10',
  })
  assert.equal(seeded.status, 200)

  const ai = await t.connect(user, 'Claude')
  const cardHost = await connectMcp(ai.tokens.access_token, true)
  const plainHost = await connectMcp(ai.tokens.access_token, false)

  try {
    const httpOnlyTools = ['read_progress', 'sync_progress', 'clear_progress', 'delete_account']
    for (const host of [cardHost, plainHost]) {
      const names = (await host.client.listTools()).tools.map(tool => tool.name)
      for (const forbidden of httpOnlyTools) {
        assert.equal(names.includes(forbidden), false, `${forbidden} must never appear in MCP tools/list`)
      }

      // Calling each HTTP-only action directly via tools/call must fail and leave DB intact.
      for (const forbidden of httpOnlyTools) {
        const res = await host.client.callTool({ name: forbidden, arguments: {} })
        assert.equal(res.isError, true, `${forbidden} must be rejected via MCP tools/call`)
      }
    }

    // Verify the learner's progress was NOT wiped or modified by the blocked MCP calls.
    const afterAttempt = await t.call('GET', '/api/progress', user)
    assert.equal(afterAttempt.status, 200)
    assert.deepEqual(afterAttempt.body.progress['local-course-1'].completedLessonIds, ['l1'])
    assert.deepEqual(afterAttempt.body.library, ['sample-orbits-and-gravity'])

    // Verify a plain (non-card) AI OAuth host cannot invoke appOnly card tools either.
    const made = await t.call('POST', '/api/courses', user, { course: sampleCourse('sec-card-only') })
    const courseId = made.body.id as string
    for (const [tool, args] of [
      ['person_edit', { courseId, ops: [setText('steeper', 'compare', 'Forged')] }],
      ['allow_publish', { courseId }],
      ['take_back', { courseId }],
    ] as const) {
      const refused = await plainHost.client.callTool({ name: tool, arguments: args as any })
      assert.equal(refused.isError, true, `plain MCP host must not call appOnly tool ${tool}`)
    }

    // Defense in depth: even calling runAction directly with a connection caller and forged person actor is refused.
    const forgedCaller = { userId: user, via: 'connection' as const, connectionId: 'conn-1', app: 'Claude' }
    const forgedActor = { kind: 'person' as const, id: user }
    for (const action of ['read_progress', 'sync_progress', 'clear_progress', 'delete_account'] as const) {
      const direct = await runAction(t.db, forgedCaller, forgedActor, action, {})
      assert.equal(direct.ok, false)
      if (!direct.ok) assert.equal(direct.status, 403)
    }

    // Clerk HTTP session still works for progress and account deletion.
    const cleared = await t.call('DELETE', '/api/progress', user)
    assert.equal(cleared.status, 200)
    const deleted = await t.call('DELETE', '/api/account', user)
    assert.equal(deleted.status, 200)
    assert.deepEqual(deleted.body, { deleted: true })
  } finally {
    await cardHost.close()
    await plainHost.close()
  }
})

it('resolves DEFAULT_APP_HTML_PATH to root dist/mcp-app/course-window-1.html and serves it when built', async () => {
  const expectedPath = path.resolve(fileURLToPath(new URL('../../dist/mcp-app/course-window-1.html', import.meta.url)))
  assert.equal(path.resolve(DEFAULT_APP_HTML_PATH), expectedPath)

  const built = await access(expectedPath).then(() => true, () => false)
  if (!built) return

  const ai = await t.connect('user_mcp_ui_bundle', 'Claude')
  const host = await connectMcp(ai.tokens.access_token, true)
  try {
    const res = await host.client.readResource({ uri: MCP_APP_RESOURCE_URI })
    const html = (res.contents[0] as { text: string }).text
    assert.ok(html.length > 5000, 'built MCP Course Window HTML should be a full single-file bundle')
    assert.doesNotMatch(html, /bundle is not built yet/i)
  } finally {
    await host.close()
  }
})
