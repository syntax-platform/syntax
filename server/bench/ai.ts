// Runs one AI with nothing but what it is given: no files, no other tools, none of this computer's own settings.
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

export interface Asked { prompt: string; model: string; effort: string; mcp?: { url: string; token: string }; /** The folder of Syntax's command (syntax-cli), used in place of the MCP. */ cli?: string; minutes?: number; /** The JSON Schema of the answer, which then comes back as JSON. */ shape?: unknown; /** Called when the AI stops: what the person says next, or nothing to end. */ next?: () => Promise<string | undefined> }
/** `read` counts the whole chat again for every call, as an AI app does. `chat` is how long the chat was at its end. */
export interface Tokens { read: number; wrote: number; chat: number }
export interface Call { tool: string; input: any; answer: string; refused: boolean; /** How long the chat was, in tokens, once the AI had written this call. */ chat?: number }

export function ask({ prompt, model, effort, mcp, cli, minutes = 20, shape, next }: Asked): Promise<{ text: string; calls: Call[]; cost: number; tokens: Tokens; seconds: number; turns: number }> {
  const started = Date.now()
  const args = ['-p', '--model', model, '--effort', effort, '--setting-sources', 'project', '--strict-mcp-config', '--tools', cli ? 'Bash,Write,Edit' : '', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--system-prompt', cli ? 'You are a helpful assistant with a terminal. The `syntax` command makes courses in Syntax. Use only that command, and files here for its JSON.' : 'You are a helpful assistant in a chat app.']
  if (shape) args.push('--json-schema', JSON.stringify(shape))
  if (cli) args.push('--allowedTools', 'Bash(syntax:*)', '--permission-mode', 'acceptEdits')
  else if (mcp) args.push('--mcp-config', JSON.stringify({ mcpServers: { syntax: { type: 'http', url: mcp.url, headers: { Authorization: `Bearer ${mcp.token}` } } } }), '--allowedTools', 'mcp__syntax')
  return new Promise((resolve, reject) => {
    const cwd = mkdtempSync(path.join(tmpdir(), 'syntax-bench-'))
    const bin = mkdtempSync(path.join(tmpdir(), 'syntax-bin-'))
    if (cli) writeFileSync(path.join(bin, 'syntax'), `#!/bin/sh\nexec node "${cli}/src/cli.ts" "$@"\n`, { mode: 0o755 })
    const env = cli && mcp ? { ...process.env, PATH: `${bin}:${process.env.PATH}`, SYNTAX_SERVER: new URL(mcp.url).origin, SYNTAX_TOKEN: mcp.token, XDG_CONFIG_HOME: bin + '-own' } : process.env
    const child = spawn('claude', args, { cwd, env, stdio: ['pipe', 'pipe', 'inherit'] })
    const stop = setTimeout(() => child.kill(), minutes * 60_000)
    const say = (content: string) => child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`)
    say(prompt)
    let turns = 1
    let rest = ''
    let text = ''
    let cost = 0
    let failed = ''
    const tokens: Tokens = { read: 0, wrote: 0, chat: 0 }
    const calls = new Map<string, Call>()
    child.stdout.on('data', chunk => {
      const lines = (rest + chunk).split('\n')
      rest = lines.pop()!
      for (const line of lines) {
        if (!line.startsWith('{')) continue
        const event = JSON.parse(line)
        const used = event.type === 'assistant' && event.message?.usage
        if (used) tokens.chat = used.input_tokens + (used.cache_read_input_tokens ?? 0) + (used.cache_creation_input_tokens ?? 0) + used.output_tokens
        if (event.type === 'result') {
          if (event.is_error) failed = String(event.result ?? event.subtype)
          const all = Object.values(event.modelUsage ?? {}) as Record<string, number>[]
          tokens.read = all.reduce((sum, one) => sum + one.inputTokens! + one.cacheReadInputTokens! + one.cacheCreationInputTokens!, 0)
          tokens.wrote = all.reduce((sum, one) => sum + one.outputTokens!, 0)
          text += (text && '\n\n') + (event.structured_output ? JSON.stringify(event.structured_output) : event.result ?? '')
          cost = event.total_cost_usd ?? cost
          void Promise.resolve(next?.()).then(more => { if (more) { turns++; say(more) } else child.stdin.end() }, reject)
        }
        for (const part of Array.isArray(event.message?.content) ? event.message.content : []) {
          if (part.type === 'tool_use') calls.set(part.id, { tool: part.name.replace('mcp__syntax__', ''), input: part.input, answer: '', refused: false, chat: tokens.chat })
          const call = part.type === 'tool_result' && calls.get(part.tool_use_id)
          if (call) Object.assign(call, { answer: typeof part.content === 'string' ? part.content : (part.content ?? []).map((c: any) => c.text ?? '').join('\n'), refused: !!part.is_error })
        }
      }
    })
    child.on('error', reject)
    child.on('close', () => {
      clearTimeout(stop)
      // A usage limit or a stop is our trouble. It must never look like an AI that made nothing.
      if (failed || !text) return reject(new Error(`The AI did not finish: ${failed || 'it stopped without an answer'}`))
      resolve({ text, calls: [...calls.values()], cost, tokens, turns, seconds: Math.round((Date.now() - started) / 1000) })
    })
  })
}
