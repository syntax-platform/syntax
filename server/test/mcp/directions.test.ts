import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { INSTRUCTIONS, SKILLS } from '@syntax-platform/mcp/directions'
import { z } from 'zod'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('serves the directions every way a host can read them', async () => {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_directions', 'Editor')).tokens.access_token}` } },
  })
  const client = new Client({ name: 'directions-test', version: '0.1.0' })
  await client.connect(transport)
  try {
    const skill = SKILLS.find(s => s.name === 'making-a-course')!
    const uri = 'skill://making-a-course/SKILL.md'
    // 1. The instructions, when the AI connects.
    assert.equal(client.getInstructions(), INSTRUCTIONS)
    // ChatGPT is sure to see only the first 512 characters, so the way of working is whole by then.
    assert.match(INSTRUCTIONS.slice(0, 512), /plan_course.*key.*write_lesson.*edit_course\./s)
    // 2. The tool descriptions come from directions/tools.md.
    const listLessonTypes = (await client.listTools()).tools.find(tool => tool.name === 'plan_course')!
    assert.match(listLessonTypes.description ?? '', /Start here for any new course/)
    // 3. The skill as a resource.
    assert.ok((await client.listResources()).resources.some(r => r.uri === uri && r.mimeType === 'text/markdown'))
    const read = await client.readResource({ uri })
    assert.equal((read.contents[0] as { text: string }).text, skill.text)
    // 4. The skills extension: declared, listed with a digest of the file, and got by its uri.
    assert.deepEqual((client.getServerCapabilities() as any).extensions, { 'io.modelcontextprotocol/skills': {} })
    const listed = await client.request({ method: 'skills/list', params: {} }, z.object({ skills: z.array(z.any()), ttlMs: z.number(), cacheScope: z.string() }).passthrough())
    assert.deepEqual(listed.skills.map(s => s.frontmatter.name), SKILLS.map(s => s.name))
    assert.equal(listed.skills[0].frontmatter.name, 'making-a-course')
    assert.deepEqual(listed.skills[0].frontmatter, { name: 'making-a-course', description: skill.description })
    const digest = 'sha256:' + createHash('sha256').update(skill.text).digest('hex')
    assert.deepEqual(listed.skills[0].resources[0], { uri, digest, size: Buffer.byteLength(skill.text) })
    const got = await client.request({ method: 'skills/get', params: { uri } }, z.object({ skill: z.any() }).passthrough())
    assert.equal(got.skill.uri, uri)
    await assert.rejects(() => client.request({ method: 'skills/get', params: { uri: 'skill://nothing/SKILL.md' } }, z.any()), /No skill at/)
    // 5. As prompts, which some apps list as commands.
    assert.deepEqual((await client.listPrompts()).prompts.map(p => p.name), SKILLS.map(s => s.name))
    assert.match(((await client.getPrompt({ name: 'making-a-course' })).messages[0]!.content as { text: string }).text, /^# Making a course/)
    // 6. The guide tool, for hosts with none of these: how to change a course and the topics to open, then each topic.
    const guide = async (args: Record<string, unknown>) => (await client.callTool({ name: 'guide', arguments: args }) as any).content[0].text as string
    const start = await guide({})
    assert.match(start, /^# Syntax courses[\s\S]*call plan_course[\s\S]*## Changing a course[\s\S]*edit_course/)
    // One line for each of the 30 skills, and nothing of what plan_course hands out, so it is not read twice.
    assert.ok(start.length < 3500, `${start.length}`)
    for (const { name, body } of SKILLS) {
      assert.match(start, new RegExp(`^- ${name}: `, 'm'))
      assert.equal(await guide({ topic: name }), body)
    }
    const two = await guide({ topic: 'making-a-course, working-with-course-files' })
    assert.ok(two.includes('# Making a course') && two.includes('# Working with course files'))
    const wrong = await client.callTool({ name: 'guide', arguments: { topic: 'nothing' } }) as any
    assert.match(wrong.content[0].text, /No guide topic "nothing"\. The topics are: making-a-course, /)
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await client.close()
  }
})


it('gives browser clients a playable card and teaching through tools without exposing the skill catalogue', async () => {
  for (const name of ['openai-mcp', 'claude-ai', 'Gemini']) {
    const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_browser_directions', name)).tokens.access_token}` } },
    })
    const client = new Client({ name, version: '1' })
    await client.connect(transport)
    try {
      const caps = client.getServerCapabilities()
      assert.equal(caps?.prompts, undefined)
      assert.equal(caps?.extensions?.['io.modelcontextprotocol/skills'], undefined)
      const { resources } = await client.listResources()
      assert.deepEqual(resources.map(item => item.name), ['Syntax first questions', 'Syntax course card'])
      await assert.rejects(client.readResource({ uri: 'skill://making-a-course/SKILL.md' }), /nothing at/)
      const help = await client.callTool({ name: 'guide', arguments: {} })
      assert.match(JSON.stringify(help.content), /plan_course/)
      assert.doesNotMatch(JSON.stringify(help.content), /Open a topic|SKILL.md/)
      const plan = await client.callTool({ name: 'plan_course', arguments: { subject: 'code', topic: 'Python', learner: 'A first programming course', experience: 'new', length: 'medium' } })
      assert.match(JSON.stringify(plan.content), /Skip the course overview/)
    } finally {
      await transport.terminateSession().catch(() => undefined)
      await client.close()
    }
  }
})
