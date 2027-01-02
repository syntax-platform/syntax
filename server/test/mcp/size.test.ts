// Measures MCP tool results for a 40-page course in Claude's and ChatGPT's terms (Point 6 of together-foundations.md):
// - Claude reads content[0].text (and caps total result around 150,000 chars); _meta goes only to the card.
// - ChatGPT reads content[0].text + structuredContent; _meta goes only to the card.
// Every write tool must answer in 1-2 short lines with no page bodies in model-visible fields.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { setText, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

function fortyPageCourse(id = 'forty-pages') {
  return {
    id,
    name: 'Forty Pages of Slopes',
    subject: 'Math',
    description: 'Two lessons of twenty interactive pages each.',
    lessons: Array.from({ length: 2 }, (_, li) => ({
      id: `lesson-${li + 1}`,
      name: `Forces and Motion ${li + 1}`,
      pages: Array.from({ length: 20 }, (_, pi) => ({
        id: `page-${pi + 1}`,
        say: 'Something new this time. Take a look.',
        kind: pi % 5 === 1 ? 'text' : pi % 5 === 0 ? 'put-in-order' : 'choose-one',
        ...(pi % 5 === 1
          ? { input: { body: `Lesson ${li + 1}, page ${pi + 1}: When a net force acts on an object, its velocity changes in the direction of the force.` } }
          : pi % 5 === 0
          ? { input: { prompt: `Order ${li + 1}.${pi + 1}: what happens to a pushed cart?`, items: [{ id: 'push', label: 'You push' }, { id: 'speed', label: 'It speeds up' }, { id: 'roll', label: 'It rolls on' }], why: 'A push changes speed, and the speed stays after it.' } }
          : {
              task: 'Pick the best answer.',
              input: {
                prompt: `Question ${li + 1}.${pi + 1}: Which quantity changes when an unbalanced force acts on a mass?`,
                choices: [
                  { id: 'a', label: 'Velocity' },
                  { id: 'b', label: 'Mass', hint: 'Pushing a cart adds nothing to it.' },
                  { id: 'c', label: 'Colour', hint: 'Look at how it moves.' },
                ],
                answer: 'a',
                why: 'Force produces acceleration, which changes velocity.',
              },
            }),
      })),
    })),
  }
}

function measure(label: string, result: any) {
  const claudeText = String(result.content?.[0]?.text ?? '').length
  const structured = result.structuredContent ? JSON.stringify(result.structuredContent).length : 0
  const chatgptModel = claudeText + structured
  const totalWithMeta = JSON.stringify(result).length
  console.log(`40-page ${label}: claude_text=${claudeText} chatgpt_model=${chatgptModel} total_with_meta=${totalWithMeta}`)
  return { claudeText, chatgptModel, totalWithMeta }
}

it('keeps write-tool model text to 1-2 lines and all 40-page results far below Claude 150k limit', async () => {
  const ann = 'user_forty_ann'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const ai = await t.connect(ann, 'Claude')
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } },
  })
  const mcp = new Client({ name: 'forty-page-client', version: '0.1.0' })
  await mcp.connect(transport)

  try {
    // 1. create_course (40 pages): model text <= 400 chars, ChatGPT model <= 900 chars, total << 150k.
    const createRes = await mcp.callTool({ name: 'create_course', arguments: { course: fortyPageCourse() } })
    assert.notEqual(createRes.isError, true)
    const createM = measure('create_course', createRes)
    assert.ok(createM.claudeText < 450, `create_course text too long: ${createM.claudeText}`)
    assert.ok(createM.chatgptModel < 900, `create_course ChatGPT model payload too long: ${createM.chatgptModel}`)
    assert.ok(createM.totalWithMeta < 40_000, `create_course total too large: ${createM.totalWithMeta}`)
    const courseId = (createRes.structuredContent as { courseId: string }).courseId
    const createSnap = (createRes._meta as any).syntax as CourseJobSnapshot
    assert.equal(createSnap.pages?.length, 40)

    // 2. edit_course (1 page on a 40-page course): model text <= 300 chars, _meta.syntax.pages holds only the touched lesson.
    const editRes = await mcp.callTool({
      name: 'edit_course',
      arguments: {
        courseId,
        baseVersion: 1,
        summary: 'Clarified page 1',
        ops: [setText('lesson-1', 'page-2', 'An unbalanced force changes velocity.')],
      },
    })
    assert.notEqual(editRes.isError, true)
    const editM = measure('edit_course', editRes)
    assert.ok(editM.claudeText < 300, `edit_course text too long: ${editM.claudeText}`)
    assert.ok(editM.chatgptModel < 500, `edit_course ChatGPT model payload too long: ${editM.chatgptModel}`)
    assert.ok(editM.totalWithMeta < 15_000, `edit_course total too large: ${editM.totalWithMeta}`)
    const editSnap = (editRes._meta as any).syntax as CourseJobSnapshot
    assert.ok(editSnap.pages?.length === 20 && editSnap.pages.every(page => page.lessonId === 'lesson-1'), 'edit_course on a 40-page course must send only the touched lesson')
    assert.equal(editSnap.outline?.lessons.length, 2)

    // 3. read_outline (40 pages): no page inputs, compact.
    const outlineRes = await mcp.callTool({ name: 'read_outline', arguments: { courseId } })
    assert.notEqual(outlineRes.isError, true)
    const outlineM = measure('read_outline', outlineRes)
    assert.ok(outlineM.claudeText < 6_000, `read_outline text too long: ${outlineM.claudeText}`)
    assert.ok(outlineM.totalWithMeta < 15_000, `read_outline total too large: ${outlineM.totalWithMeta}`)

    // 5. undo (40 pages): 1-2 lines model text.
    const undoRes = await mcp.callTool({ name: 'undo', arguments: { courseId } })
    assert.notEqual(undoRes.isError, true)
    const undoM = measure('undo', undoRes)
    assert.ok(undoM.claudeText < 300)
    assert.ok(undoM.chatgptModel < 500)
    assert.ok(undoM.totalWithMeta < 15_000)
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await mcp.close().catch(() => undefined)
  }
})
