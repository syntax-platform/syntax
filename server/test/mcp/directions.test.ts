import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { INSTRUCTIONS } from '@syntax-platform/mcp/directions'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('serves the directions as instructions, tool descriptions and answers, and no skills of its own', async () => {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_directions', 'Editor')).tokens.access_token}` } },
  })
  const client = new Client({ name: 'directions-test', version: '0.1.0' })
  await client.connect(transport)
  try {
    assert.equal(client.getInstructions(), INSTRUCTIONS)
    // ChatGPT is sure to see only the first 512 characters, so the way of working is whole by then.
    assert.match(INSTRUCTIONS.slice(0, 512), /blueprint_course.*key.*write_lesson/s)
    const tools = (await client.listTools()).tools
    assert.match(tools.find(tool => tool.name === 'blueprint_course')!.description ?? '', /Start here for any new course/)
    assert.equal(tools.find(tool => tool.name === 'guide'), undefined)
    assert.equal(client.getServerCapabilities()?.prompts, undefined)
    assert.deepEqual((await client.listResources()).resources.map(item => item.name), ['Syntax course card'])
  } finally {
    await transport.terminateSession().catch(() => undefined)
    await client.close()
  }
})

it('gives browser clients a playable card and the teaching in the answers to their calls', async () => {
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
      const blueprint = await client.callTool({ name: 'blueprint_course', arguments: { subject: 'code', topic: 'Python', learner: 'A first programming course', request: 'ready' } })
      assert.match(JSON.stringify(blueprint.content), /## The blueprint.*first chapter gives the learner a small success/)
    } finally {
      await transport.terminateSession().catch(() => undefined)
      await client.close()
    }
  }
})
