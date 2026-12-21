import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { INSTRUCTIONS, SKILLS } from '@syntax-platform/course/directions'
import { z } from 'zod'
import { setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('serves the directions every way a host can read them', async () => {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_directions', 'Claude')).tokens.access_token}` } },
  })
  const client = new Client({ name: 'directions-test', version: '0.1.0' })
  await client.connect(transport)
  try {
    const skill = SKILLS.find(s => s.name === 'make-a-course')!
    const uri = 'skill://make-a-course/SKILL.md'
    // 1. The instructions, when the AI connects.
    assert.equal(client.getInstructions(), INSTRUCTIONS)
    // 2. The tool descriptions come from directions/tools.md.
    const listKinds = (await client.listTools()).tools.find(tool => tool.name === 'list_kinds')!
    assert.match(listKinds.description ?? '', /Page kinds and edits/)
    // 3. The skill as a resource.
    assert.ok((await client.listResources()).resources.some(r => r.uri === uri && r.mimeType === 'text/markdown'))
    const read = await client.readResource({ uri })
    assert.equal((read.contents[0] as { text: string }).text, skill.text)
    // 4. The skills extension: declared, listed with a digest of the file, and got by its uri.
    assert.deepEqual((client.getServerCapabilities() as any).extensions, { 'io.modelcontextprotocol/skills': {} })
    const listed = await client.request({ method: 'skills/list', params: {} }, z.object({ skills: z.array(z.any()), ttlMs: z.number(), cacheScope: z.string() }).passthrough())
    assert.equal(listed.skills.length, 1)
    assert.deepEqual(listed.skills[0].frontmatter, { name: 'make-a-course', description: skill.description })
    const digest = 'sha256:' + createHash('sha256').update(skill.text).digest('hex')
    assert.deepEqual(listed.skills[0].resources, [{ uri, digest, size: Buffer.byteLength(skill.text) }])
    const got = await client.request({ method: 'skills/get', params: { uri } }, z.object({ skill: z.any() }).passthrough())
    assert.equal(got.skill.uri, uri)
    await assert.rejects(() => client.request({ method: 'skills/get', params: { uri: 'skill://nothing/SKILL.md' } }, z.any()), /No skill at/)
    // 5. The guide tool, for hosts without skills: its topics, then one topic's words.
    const guide = async (args: Record<string, unknown>) => JSON.parse((await client.callTool({ name: 'guide', arguments: args }) as any).content[0].text)
    const { topics } = await guide({})
    assert.deepEqual(topics.map((t: { topic: string }) => t.topic), ['plan-it-first', 'write-it-well', 'with-syntaxs-tools', 'with-the-syntax-course-command', 'publishing'])
    for (const { topic } of topics.slice(0, -1)) assert.ok(skill.body.includes((await guide({ topic })).text))
    assert.match((await guide({ topic: 'publishing' })).text, /publish_course/)
    const wrong = await client.callTool({ name: 'guide', arguments: { topic: 'nothing' } }) as any
    assert.match(wrong.content[0].text, /No guide topic "nothing"\. The topics are: plan-it-first/)
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await client.close()
  }
})
