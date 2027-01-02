import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { ACTIONS, MCP_APP_MIME_TYPE, MCP_APP_RESOURCE_URI, type CourseJobSnapshot } from '@syntax-platform/course/actions'
import { QUESTIONS_URI } from '@syntax-platform/mcp/first-questions'
import { lessonTypesFor } from '../../src/tools.ts'
import { sampleCourse, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

async function connectMcp(accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  })
  const client = new Client({ name: 'syntax-test-client', version: '0.1.0' })
  await client.connect(transport)
  return {
    client,
    transport,
    close: async () => {
      await transport.terminateSession().catch(() => undefined)
      await client.close().catch(() => undefined)
    },
  }
}

function parseJson(result: any) {
  assert.notEqual(result.isError, true, `unexpected tool error: ${result.content?.[0]?.text}`)
  return JSON.parse(result.content[0].text)
}

it('requires OAuth bearer auth on /mcp and advertises protected-resource metadata', async () => {
  const unauth = await fetch(`${t.base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
  assert.equal(unauth.status, 401)
  assert.match(unauth.headers.get('www-authenticate') ?? '', /oauth-protected-resource/)
  const meta = await (await fetch(`${t.base}/.well-known/oauth-protected-resource/mcp`)).json() as any
  assert.equal(meta.resource, `${t.base}/mcp`)
  assert.deepEqual(meta.authorization_servers, [t.base])
})

it('connects a real MCP client, lists ~8 KB of tools, builds a course with every kind, edits, refuses usefully, isolates accounts, undoes the run and stops on disconnect', async () => {
  const ann = 'user_mcp_ann'
  const bob = 'user_mcp_bob'
  const annAi = await t.connect(ann, 'Claude')
  const bobAi = await t.connect(bob, 'ChatGPT')

  const mcpAnn = await connectMcp(annAi.tokens.access_token)
  const mcpBob = await connectMcp(bobAi.tokens.access_token)
  try {
    assert.match(mcpAnn.client.getInstructions() ?? '', /plan_course.*edit_course.*press Publish/s)
    // 1. Tool list: unique names matching ACTIONS, under 8 KB (with _meta.ui), no publishing tools.
    const listed = await mcpAnn.client.listTools()
    const names = listed.tools.map(tool => tool.name)
    assert.equal(new Set(names).size, names.length, 'tool names must be unique')
    // A host that does not draw cards is never shown card-only or HTTP-only tools.
    assert.deepEqual([...names].sort(), Object.keys(ACTIONS).filter(name => !('appOnly' in ACTIONS[name as keyof typeof ACTIONS]) && !('httpOnly' in ACTIONS[name as keyof typeof ACTIONS]) && !('quiet' in ACTIONS[name as keyof typeof ACTIONS])).sort())
    // publish_course works only on the person's permission from the card; the rest stay theirs alone.
    assert.equal(names.some(n => /^(remove|restore|member|link|unpublish)/.test(n)), false)
    // A title and the hints are for the app, and no model reads them.
    const modelSize = JSON.stringify(listed.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))).length
    assert.ok(modelSize < 8000, `MCP model-visible tool list is ${modelSize} bytes (must be under 8000)`)
    const totalSize = JSON.stringify(listed.tools).length
    // The shapes of the answers are for the app, not for the model to read.
    assert.ok(totalSize < 12_200, `MCP total tool list with _meta.ui and answer shapes is ${totalSize} bytes`)
    const cardTools = listed.tools
      .filter(tool => (tool._meta as any)?.ui?.resourceUri === MCP_APP_RESOURCE_URI)
      .map(tool => tool.name)
      .sort()
    assert.deepEqual(cardTools, ['edit_course', 'publish_course', 'write_lesson'])

    // Resources: the first questions and the course are listed, and readable with MCP App MIME type.
    const resources = await mcpAnn.client.listResources()
    assert.deepEqual(resources.resources.map(one => one.uri), [QUESTIONS_URI, MCP_APP_RESOURCE_URI])
    assert.equal(resources.resources[0]!.mimeType, MCP_APP_MIME_TYPE)
    const htmlRes = await mcpAnn.client.readResource({ uri: MCP_APP_RESOURCE_URI })
    assert.equal(htmlRes.contents[0]!.mimeType, MCP_APP_MIME_TYPE)
    // The card reaches the server only through the host (callServerTool), so it asks for no network.
    assert.equal((htmlRes.contents[0]!._meta as any)?.ui?.csp, undefined)
    assert.match((htmlRes.contents[0] as any).text, /<html/i)

    // 2. Discover every lesson type via list_lesson_types + read_lesson_types and build a course with one page of every kind.
    const typesAnswer = parseJson(await mcpAnn.client.callTool({ name: 'list_lesson_types', arguments: {} }))
    const allTypeNames = lessonTypesFor({ kind: 'ai' }).names()
    assert.deepEqual(typesAnswer.lessonTypes.map((k: { kind: string }) => k.kind).sort(), [...allTypeNames].sort())

    const pages: any[] = []
    for (let i = 0; i < allTypeNames.length; i++) {
      const lessonTypeName = allTypeNames[i]!
      const typeInfo = parseJson(await mcpAnn.client.callTool({ name: 'read_lesson_types', arguments: { types: lessonTypeName } }))
      pages.push({
        say: 'Something new this time. Take a look.',
        id: `p-${i + 1}`,
        kind: lessonTypeName,
        task: typeInfo.task,
        input: typeInfo.example,
      })
    }

    const createRes = await mcpAnn.client.callTool({
      name: 'create_course',
      arguments: {
        course: {
          id: 'all-kinds-mcp',
          name: 'All Kinds Course',
          subject: 'Math',
          lessons: [{ id: 'lesson-all', name: 'Every Kind', pages }],
        },
      },
    })
    assert.notEqual(createRes.isError, true)
    assert.match((createRes.content as any)[0].text, /Created "All Kinds Course"/)
    const created = createRes.structuredContent as { courseId: string; version: number; runId: string }
    const courseId = created.courseId
    assert.equal(created.version, 1)

    // Tool result _meta.syntax carries full CourseJobSnapshot for the chat card.
    const createMeta = (createRes._meta as any)?.syntax as CourseJobSnapshot
    assert.ok(createMeta, 'tool result must carry _meta.syntax')
    const madeRun = createMeta.runId
    assert.equal(created.runId, madeRun)
    assert.match((createRes.content as any)[0].text, /only the making of this course/)
    assert.equal(createMeta.aiName, 'Claude')
    assert.equal(createMeta.connected, true)
    assert.equal(createMeta.courseId, courseId)
    assert.equal(createMeta.courseName, 'All Kinds Course')
    assert.equal(createMeta.courseStatus, 'draft')
    assert.equal(createMeta.active?.lessonId, 'lesson-all')
    assert.equal(createMeta.active?.pageId, 'p-1')
    assert.equal(createMeta.active?.pageNumber, 1)
    assert.equal(createMeta.state, 'finished')
    assert.equal(createMeta.version, 1)
    assert.equal(createMeta.pages?.length, allTypeNames.length)
    assert.equal(createMeta.outline?.lessons.length, 1)
    assert.match(createMeta.urls?.publish ?? '', new RegExp(`/create\\?publish=${courseId}$`))
    assert.match(createMeta.urls?.create ?? '', new RegExp(`/create\\?course=${courseId}$`))

    // 3. Edit the course and check updated progress metadata + read_lesson.
    const editRes = await mcpAnn.client.callTool({
      name: 'edit_course',
      arguments: {
        courseId,
        baseVersion: 1,
        summary: 'Renamed the first lesson',
        ops: [
          { op: 'lesson.rename', args: { lessonId: 'lesson-all', name: 'Every Single Kind' } },
          { op: 'page.add', args: { lessonId: 'lesson-all', page: { id: 'p-extra', kind: 'text', say: 'One more page, and then it is done.', input: { body: 'Added over MCP.' } } } },
        ],
      },
    })
    assert.notEqual(editRes.isError, true)
    assert.match((editRes.content as any)[0].text, /Saved version 2 of "All Kinds Course"/)
    const edited = editRes.structuredContent as { courseId: string; version: number; runId: string }
    assert.equal(edited.version, 2)
    assert.match(edited.runId, /^day_/)
    assert.notEqual(edited.runId, madeRun)
    assert.match((editRes.content as any)[0].text, new RegExp(`runId: ${edited.runId} \\(for undo_run: all Claude did to this course that day`))
    const editMeta = (editRes._meta as any)?.syntax as CourseJobSnapshot
    assert.equal(editMeta.courseId, courseId)
    assert.equal(editMeta.active?.lessonId, 'lesson-all')
    assert.equal(editMeta.active?.pageId, 'p-extra')
    assert.equal(editMeta.version, 2)
    assert.equal(editMeta.state, 'finished')
    assert.equal(editMeta.pages?.length, allTypeNames.length + 1)

    const lesson = parseJson(await mcpAnn.client.callTool({ name: 'read_lesson', arguments: { courseId, lessonId: 'lesson-all' } }))
    assert.equal(lesson.lesson.name, 'Every Single Kind')
    assert.equal(lesson.lesson.pages.length, allTypeNames.length + 1)

    // 4. Useful refusals: stale baseVersion and unknown lesson.
    const staleRes = await mcpAnn.client.callTool({
      name: 'edit_course',
      arguments: { courseId, baseVersion: 1, ops: [{ op: 'course.rename', args: { name: 'Stale' } }] },
    })
    assert.equal(staleRes.isError, true)
    assert.match((staleRes.content as any)[0].text, /read_outline.*baseVersion 2/i)

    const badLessonRes = await mcpAnn.client.callTool({
      name: 'read_lesson',
      arguments: { courseId, lessonId: 'no-such-lesson' },
    })
    assert.equal(badLessonRes.isError, true)
    assert.match((badLessonRes.content as any)[0].text, /lesson-all/)

    // 5. Second account's AI cannot see or touch Ann's course.
    const bobList = parseJson(await mcpBob.client.callTool({ name: 'list_courses', arguments: {} }))
    assert.equal(bobList.courses.some((c: { id: string }) => c.id === courseId), false)
    const bobRead = await mcpBob.client.callTool({ name: 'read_course', arguments: { courseId } })
    assert.equal(bobRead.isError, true)
    assert.match((bobRead.content as any)[0].text, /no course/i)
    const bobEdit = await mcpBob.client.callTool({
      name: 'edit_course',
      arguments: { courseId, ops: [{ op: 'course.rename', args: { name: 'Hijacked' } }] },
    })
    assert.equal(bobEdit.isError, true)

    // 6. The run of the making was only that: with work after it, the course stays. The day's edits come back as one.
    const tooMuch = await mcpAnn.client.callTool({ name: 'undo_run', arguments: { runId: madeRun } })
    assert.match((tooMuch.content as any)[0].text, /Undid 0 courses\. Kept 1/)
    const undoToolRes = await mcpAnn.client.callTool({ name: 'undo_run', arguments: { runId: edited.runId } })
    assert.notEqual(undoToolRes.isError, true)
    assert.match((undoToolRes.content as any)[0].text, /Undid 1 course/)
    const undoRes = undoToolRes.structuredContent as { undone: { id: string }[]; kept: unknown[] }
    assert.equal(undoRes.undone.length, 1)
    assert.equal(undoRes.undone[0]!.id, courseId)
    assert.deepEqual(undoRes.kept, [])
    const afterUndo = await mcpAnn.client.callTool({ name: 'read_course', arguments: { courseId } })
    assert.notEqual(afterUndo.isError, true)
    const asMade = parseJson(afterUndo).course
    assert.deepEqual([asMade.lessons[0].name, asMade.lessons[0].pages.length], ['Every Kind', allTypeNames.length])

    // 7. Disconnecting Ann's AI immediately invalidates its live MCP session.
    const conns = (await t.call('GET', '/api/connections', ann)).body.connections
    assert.equal((await t.call('DELETE', `/api/connections/${conns[0].id}`, ann)).status, 200)
    await assert.rejects(() => mcpAnn.client.callTool({ name: 'list_courses', arguments: {} }))
  } finally {
    await mcpAnn.close()
    await mcpBob.close()
  }
})

it('gives a small AI actionable refusals on the first try across two independent walks', async () => {
  for (const pass of [1, 2]) {
    const user = `user_mcp_small_${pass}`
    const ai = await t.connect(user, 'Claude')
    const mcp = await connectMcp(ai.tokens.access_token)
    try {
      // Trying to publish unasked explains what the person does first.
      const made = await mcp.client.callTool({ name: 'create_course', arguments: { course: sampleCourse(`small-pub-${pass}`) } })
      const pubTry = await mcp.client.callTool({ name: 'publish_course', arguments: { courseId: (made.structuredContent as any).courseId } })
      assert.equal(pubTry.isError, true)
      assert.match((pubTry.content as any)[0].text, /not allowed you to publish.*press Publish in the card/is)

      // Bad course id: refusal does not repeat the same sentence twice on one bullet.
      const badCreate = await mcp.client.callTool({
        name: 'create_course',
        arguments: { course: { id: 'Bad ID!', name: 'Walk', subject: 'Math', lessons: [] } },
      })
      assert.equal(badCreate.isError, true)
      const badText = (badCreate.content as any)[0].text as string
      assert.match(badText, /lowercase letters and digits/i)
      const bullet = badText.split('\n').find(l => l.startsWith('- id:'))!
      assert.equal(bullet.indexOf('lowercase'), bullet.lastIndexOf('lowercase'), `duplicate fix text: ${bullet}`)

      // Discover kind from list_lesson_types + read_lesson_types, create course, edit, then undo with a wrong runId -> told where the right one is.
      const listed = parseJson(await mcp.client.callTool({ name: 'list_lesson_types', arguments: {} }))
      const firstType = listed.lessonTypes[0].kind as string
      const typeInfo = parseJson(await mcp.client.callTool({ name: 'read_lesson_types', arguments: { types: firstType } }))
      const createdRes = await mcp.client.callTool({
        name: 'create_course',
        arguments: {
          course: {
            id: `small-ai-walk-${pass}`,
            name: `Small AI Walk ${pass}`,
            subject: 'Math',
            lessons: [{ id: 'start', name: 'Start', pages: [{ id: 'p1', say: 'Here is where it starts.', kind: firstType, task: typeInfo.task, input: typeInfo.example }] }],
          },
        },
      })
      assert.notEqual(createdRes.isError, true)
      assert.equal((createdRes.structuredContent as { version: number }).version, 1)

      const wrongRun = await mcp.client.callTool({ name: 'undo_run', arguments: { runId: 'guessed-run' } })
      assert.equal(wrongRun.isError, true)
      assert.match((wrongRun.content as any)[0].text, /Send the runId that the answer to your own change gave/)

      // Acting on that refusal succeeds on the first retry, and takes back no more than that answer said.
      const said = /runId: (\S+) \(for undo_run: only the making of this course\)/.exec((createdRes.content as any)[0].text)!
      const undoneRes = await mcp.client.callTool({ name: 'undo_run', arguments: { runId: said[1] } })
      assert.notEqual(undoneRes.isError, true)
      assert.deepEqual((undoneRes.structuredContent as { undone: { id: string }[] }).undone.map(one => one.id), [(createdRes.structuredContent as any).courseId])
    } finally {
      await mcp.close()
    }
  }
})
