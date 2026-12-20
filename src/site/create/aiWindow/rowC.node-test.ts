// Real end-to-end proof for Row C (plan/design/create-together.md):
// Real MCP client -> real course server -> real card snapshot parser + savePersonEditToServer ->
// saved at once as actor.kind='person', seen in Create (/api/live + GET /api/courses/:id),
// kept by AI's next edit (stale_version forces re-read), and still there after undo_run.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { MCP_APP_MIME_TYPE, MCP_APP_RESOURCE_URI } from '@syntax-platform/course/actions'
import { setupHttp } from '../../../../server/test/helpers.ts'
import { savePersonEditToServer } from './editContext.ts'
import { mergeCardPages, snapshotFromPayload } from './mcpBridge.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('Row C: person edits words in the card while the AI works -> saved at once, seen in Create, kept by AI next edit, survives undo_run', async () => {
  const userId = 'user_row_c_author'
  const ai = await t.connect(userId, 'Claude')

  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } },
  })
  const client = new Client({ name: 'row-c-test-ai', version: '0.1.0' })
  await client.connect(transport)

  try {
    // 0. Verify the built single-file MCP App bundle is served at ui://syntax/course-window-1.html (Row B prereq).
    const resource = await client.readResource({ uri: MCP_APP_RESOURCE_URI })
    assert.equal(resource.contents[0]!.mimeType, MCP_APP_MIME_TYPE)
    assert.match((resource.contents[0] as { text: string }).text, /<html/i)

    // 1. Real AI discovers kind example and creates a course over /mcp.
    const pickKind = await client.callTool({ name: 'read_kind', arguments: { kind: 'choose-one' } })
    assert.notEqual(pickKind.isError, true)
    const pickInfo = JSON.parse((pickKind.content as Array<{ text: string }>)[0]!.text) as { task: string; example: Record<string, unknown> }
    const readKind = await client.callTool({ name: 'read_kind', arguments: { kind: 'text' } })
    assert.notEqual(readKind.isError, true)
    const readInfo = JSON.parse((readKind.content as Array<{ text: string }>)[0]!.text) as { task: string; example: Record<string, unknown> }

    const initialInput = { ...pickInfo.example, prompt: 'What is 2 + 2?' }
    const createRes = await client.callTool({
      name: 'create_course',
      arguments: {
        course: {
          id: 'row-c-live-course',
          name: 'Fractions',
          lessons: [
            {
              id: 'l-1',
              name: 'First Lesson',
              pages: [
                {
                  id: 'p-1',
                  kind: 'choose-one',
                  task: pickInfo.task,
                  input: initialInput,
                },
              ],
            },
          ],
        },
      },
    })
    assert.notEqual(createRes.isError, true, `create_course must succeed: ${JSON.stringify(createRes.content)}`)

    // 2. Card parses _meta.syntax directly using the real mcpBridge.ts parser.
    const createdAnswer = JSON.parse((createRes.content as Array<{ text: string }>)[0]!.text) as { id: string; version: number }
    const courseId = createdAnswer.id
    const { snapshot } = snapshotFromPayload(createRes)
    assert.ok(snapshot, 'card must parse CourseJobSnapshot from _meta.syntax')
    assert.equal(snapshot.courseId, courseId)
    assert.equal(snapshot.version, 1)
    assert.equal(snapshot.state, 'working')
    assert.ok(snapshot.urls?.ops, 'snapshot.urls.ops must be populated')
    assert.equal(snapshot.urls!.publish.endsWith(`/#/create?publish=${courseId}`), true)
    assert.equal(snapshot.urls!.create.endsWith(`/#/create?course=${courseId}`), true)

    const cardPages = mergeCardPages([], snapshot)
    assert.equal(cardPages.length, 1)
    assert.equal((cardPages[0]!.page.input as { prompt: string }).prompt, 'What is 2 + 2?')

    // 3. AI token MUST be refused when asking for a person-only edit token (Mismatch 4 security).
    const aiTokenAttempt = await fetch(`${t.base}/api/courses/${snapshot.courseId}/edit-token`, {
      method: 'POST',
      headers: { authorization: `Bearer ${ai.tokens.access_token}` },
    })
    assert.equal(aiTokenAttempt.status, 403, 'AI token must be refused 403 on edit-token')

    // 4. Person mints a course-scoped spe_ edit token with their Clerk session.
    const mintRes = await t.call('POST', `/api/courses/${snapshot.courseId}/edit-token`, userId)
    assert.equal(mintRes.status, 200, 'Clerk person session must mint spe_ edit token')
    const minted = mintRes.body as { token: string; opsUrl: string }
    assert.match(minted.token, /^spe_/)

    // 5. Person edits page 1's words from the card while the AI session is still working.
    const editedPrompt = 'What is 2 + 2 in base 10?'
    const editedInput = {
      ...(cardPages[0]!.page.input as Record<string, unknown>),
      prompt: editedPrompt,
    }
    const saveRes = await savePersonEditToServer({
      opsUrl: snapshot.urls!.ops!,
      editToken: minted.token,
      baseVersion: snapshot.version,
      ops: [{ op: 'page.set', args: { lessonId: 'l-1', pageId: 'p-1', input: editedInput } }],
      summary: 'Edited page 1 from chat card',
    })
    assert.equal(saveRes.ok, true, `savePersonEditToServer failed: ${saveRes.error}`)
    assert.equal(saveRes.version, 2)

    // 6. Seen immediately in Create (GET /api/courses/:id).
    const createRead = await t.call('GET', `/api/courses/${snapshot.courseId}`, userId)
    assert.equal(createRead.status, 200)
    const createCourse = (createRead.body.course ?? createRead.body.doc) as { lessons: Array<{ pages: Array<{ input: { prompt: string } }> }> }
    assert.equal(createRead.body.version, 2)
    assert.equal(createCourse.lessons[0]!.pages[0]!.input.prompt, editedPrompt)

    // 7. AI's next edit with stale baseVersion=1 is refused with stale_version so it cannot silently overwrite the person's words.
    const staleRes = await client.callTool({
      name: 'edit_course',
      arguments: {
        courseId: snapshot.courseId,
        baseVersion: 1,
        ops: [
          {
            op: 'page.add',
            args: {
              lessonId: 'l-1',
              page: {
                id: 'p-2',
                kind: 'text',
                task: readInfo.task,
                input: readInfo.example,
              },
            },
          },
        ],
      },
    })
    assert.equal(staleRes.isError, true, 'AI stale baseVersion=1 must be refused')
    assert.match((staleRes.content as Array<{ text: string }>)[0]!.text, /stale_version|version/i)

    // 8. AI re-reads, sees the person's words, and applies its next edit on baseVersion=2 -> version=3.
    const aiRead = await client.callTool({ name: 'read_lesson', arguments: { courseId: snapshot.courseId, lessonId: 'l-1' } })
    assert.notEqual(aiRead.isError, true)
    assert.match((aiRead.content as Array<{ text: string }>)[0]!.text, /What is 2 \+ 2 in base 10\?/)

    const nextAiEdit = await client.callTool({
      name: 'edit_course',
      arguments: {
        courseId: snapshot.courseId,
        baseVersion: 2,
        ops: [
          {
            op: 'page.add',
            args: {
              lessonId: 'l-1',
              page: {
                id: 'p-2',
                kind: 'text',
                task: readInfo.task,
                input: readInfo.example,
              },
            },
          },
        ],
      },
    })
    assert.notEqual(nextAiEdit.isError, true, 'AI edit on baseVersion=2 must succeed')
    const afterAiEdit = snapshotFromPayload(nextAiEdit).snapshot!
    assert.equal(afterAiEdit.version, 3)
    assert.equal(afterAiEdit.pages?.length, 2)
    assert.equal((afterAiEdit.pages![0]!.page.input as { prompt: string }).prompt, editedPrompt)

    // 9a. Undo the AI's creation run (run 1): because the person also edited this course,
    // undo_run protects the course and puts it in `kept` rather than deleting the person's work!
    const undoCreateRes = await client.callTool({
      name: 'undo_run',
      arguments: { runId: snapshot.runId },
    })
    assert.notEqual(undoCreateRes.isError, true)
    const undoCreateAnswer = JSON.parse((undoCreateRes.content as Array<{ text: string }>)[0]!.text) as {
      undone: unknown[]
      kept: Array<{ id: string; reason: string }>
    }
    assert.equal(undoCreateAnswer.kept.length, 1, 'run that created the course must not delete it after person edited it')
    assert.match(undoCreateAnswer.kept[0]!.reason, /more work/i)

    // 9b. Second AI run (edit run on existing course): AI adds page 3, person edits page 1 again,
    // undo_run on run 2 cleanly reverses AI's page 3 while the person's card edits SURVIVE!
    const transport2 = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } },
    })
    const client2 = new Client({ name: 'row-c-test-ai-run2', version: '0.1.0' })
    await client2.connect(transport2)
    try {
      const run2Edit = await client2.callTool({
        name: 'edit_course',
        arguments: {
          courseId: snapshot.courseId,
          baseVersion: 3,
          ops: [
            {
              op: 'page.add',
              args: {
                lessonId: 'l-1',
                page: {
                  id: 'p-3',
                  kind: 'text',
                  task: readInfo.task,
                  input: readInfo.example,
                },
              },
            },
          ],
        },
      })
      assert.notEqual(run2Edit.isError, true, 'Run 2 AI edit must succeed')
      const run2Snap = snapshotFromPayload(run2Edit).snapshot!
      assert.equal(run2Snap.version, 4)
      assert.equal(run2Snap.pages?.length, 3)

      // Person edits page 1 from the card while Run 2 is active.
      const secondPersonPrompt = 'What is 2 + 2? (Author final wording)'
      const saveRes2 = await savePersonEditToServer({
        opsUrl: run2Snap.urls!.ops!,
        editToken: minted.token,
        baseVersion: 4,
        ops: [
          {
            op: 'page.set',
            args: {
              lessonId: 'l-1',
              pageId: 'p-1',
              input: { ...editedInput, prompt: secondPersonPrompt },
            },
          },
        ],
        summary: 'Second card edit while Run 2 is active',
      })
      assert.equal(saveRes2.ok, true, `second savePersonEditToServer failed: ${saveRes2.error}`)
      assert.equal(saveRes2.version, 5)

      // Undo Run 2: AI's page 3 is undone, while the person's wording on page 1 SURVIVES!
      const undoRun2 = await client2.callTool({
        name: 'undo_run',
        arguments: { runId: run2Snap.runId },
      })
      assert.notEqual(undoRun2.isError, true)
      const undoRun2Answer = JSON.parse((undoRun2.content as Array<{ text: string }>)[0]!.text) as {
        undone: Array<{ id: string }>
        kept: unknown[]
      }
      assert.equal(undoRun2Answer.undone.length, 1, 'Run 2 AI edits must be undone')
      assert.equal(undoRun2Answer.kept.length, 0)

      const afterUndoRead = await t.call('GET', `/api/courses/${snapshot.courseId}`, userId)
      const afterUndoCourse = (afterUndoRead.body.course ?? afterUndoRead.body.doc) as {
        lessons: Array<{ pages: Array<{ id: string; input: { prompt?: string } }> }>
      }
      assert.equal(afterUndoCourse.lessons[0]!.pages.length, 2, 'Run 2 AI-added page 3 must be removed')
      assert.equal(
        afterUndoCourse.lessons[0]!.pages[0]!.input.prompt,
        secondPersonPrompt,
        'Person edit from the card MUST survive undo_run',
      )
    } finally {
      await transport2.terminateSession().catch(() => undefined)
      await client2.close().catch(() => undefined)
    }
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await client.close().catch(() => undefined)
  }
})
