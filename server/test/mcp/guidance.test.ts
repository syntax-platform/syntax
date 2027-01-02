// What a real AI client is told, from connecting to its last lesson, is what stands in packages/mcp/guidance.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { ACTIONS } from '@syntax-platform/course/actions'
import { ASKING, CORE, DOES, INSTRUCTIONS, PROVIDERS } from '@syntax-platform/mcp/guidance'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

for (const [name, bullets] of [['openai-mcp', PROVIDERS.chatgpt], ['claude-ai', PROVIDERS.claude], ['Gemini', PROVIDERS.gemini], ['Grok', PROVIDERS.grok], ['an-editor', undefined]] as const) {
  it(`tells ${name} how to work in the answers to its calls, with nothing for it to go and find`, async () => {
    const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_guided', name)).tokens.access_token}` } },
    })
    const client = new Client({ name, version: '1' })
    await client.connect(transport)
    try {
      assert.equal(client.getInstructions(), INSTRUCTIONS)
      const { tools } = await client.listTools()
      for (const { name, description } of tools) assert.equal(description, DOES[name as keyof typeof ACTIONS])
      assert.ok(!tools.some(({ name }) => name === 'guide'))
      const sent = JSON.stringify(tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))).length
      assert.ok(sent <= 8000, `The list of tools is ${sent} characters long.`)
      assert.equal(client.getServerCapabilities()?.prompts, undefined)
      assert.deepEqual((await client.listResources()).resources.map(item => item.name), ['Syntax first questions', 'Syntax course card'])

      const plan = async (args: object) => ((await client.callTool({ name: 'plan_course', arguments: { subject: 'coding', topic: 'Python', learner: 'A first programming course', ...args } })).content as { text: string }[])[0]!.text
      const asked = await plan({ request: 'open' })
      assert.match(asked, /How long should it be\?[\s\S]*What do you know about Python already/)
      const answers = { experience: 'new', length: 'medium' }
      const school = await plan({ request: 'school', ...answers })
      assert.ok(school.includes(ASKING))
      for (const text of [asked, school]) assert.ok(!text.includes(CORE))
      const taught = await plan({ request: 'ready', ...answers })
      assert.ok(taught.includes(CORE) && taught.length <= 8000, `${taught.length}`)
      for (const text of [school, taught]) assert.equal(bullets ? text.endsWith(`## For You\n\n${bullets}`) : !text.includes('## For You'), true)
      assert.match(await plan({ subject: 'guitar', topic: 'Chords' }), /does not make courses about this yet, under any subject\. These are open: Coding, Maths and Science \(only .*Do not call plan_course for this again/s)
    } finally {
      await transport.terminateSession().catch(() => undefined)
      await client.close()
    }
  })
}
