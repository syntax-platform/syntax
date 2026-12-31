// Runs one AI with nothing but what it is given: no files, no other tools, none of this computer's own settings.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

export interface Asked { prompt: string; model: string; effort: string; mcp?: { url: string; token: string }; /** An earlier answer's chat, to say the next thing in it. */ chat?: Chat; minutes: number }
export interface Chat { folder: string; session: string }
export interface Call { tool: string; input: unknown; answer: string; refused: boolean }
export interface Answer { text: string; calls: Call[]; chat: Chat; models: string[]; cost: number; seconds: number; /** Why there is no answer: the AI was not reached, ran out of time, or stopped with an error. */ failed?: string }

/** The same from inside an agent's chat as from a terminal: nothing of the chat that runs the test reaches its AIs. */
function cleanEnv() {
  const kept = Object.entries(process.env).filter(([name]) => !name.startsWith('CLAUDE') || name === 'CLAUDE_CONFIG_DIR' || name === 'CLAUDE_CODE_OAUTH_TOKEN')
  return { ...Object.fromEntries(kept), CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }
}

export const newChat = (): Chat => ({ folder: mkdtempSync(path.join(tmpdir(), 'syntax-course-test-')), session: '' })
export const closeChat = (chat: Chat) => rmSync(chat.folder, { recursive: true, force: true })

export function ask({ prompt, model, effort, mcp, chat = newChat(), minutes }: Asked): Promise<Answer> {
  const started = Date.now()
  const args = ['-p', '--model', model, '--effort', effort, '--setting-sources', 'project', '--strict-mcp-config', '--tools', '', '--output-format', 'stream-json', '--verbose',
    '--system-prompt', 'You are a helpful assistant in a chat app.']
  if (mcp) args.push('--mcp-config', JSON.stringify({ mcpServers: { syntax: { type: 'http', url: mcp.url, headers: { Authorization: `Bearer ${mcp.token}` } } } }), '--allowedTools', 'mcp__syntax')
  if (chat.session) args.push('--resume', chat.session)
  return new Promise(resolve => {
    const child = spawn('claude', args, { cwd: chat.folder, env: cleanEnv(), stdio: ['pipe', 'pipe', 'pipe'] })
    let late = false
    const stop = setTimeout(() => { late = true; child.kill() }, minutes * 60_000)
    child.stdin.end(prompt)
    let rest = ''
    let wrong = ''
    let text = ''
    let cost = 0
    let session = chat.session
    let finished = false
    let failed: string | undefined
    const models = new Set<string>()
    const calls = new Map<string, Call>()
    child.stderr.on('data', chunk => (wrong = (wrong + chunk).slice(-600)))
    child.stdout.on('data', chunk => {
      const lines = (rest + chunk).split('\n')
      rest = lines.pop()!
      for (const line of lines) {
        if (!line.startsWith('{')) continue
        const event = JSON.parse(line)
        if (event.session_id) session = event.session_id
        if (event.type === 'result') {
          finished = true
          text = event.result ?? ''
          cost = event.total_cost_usd ?? 0
          if (event.is_error) failed = text || event.subtype
          for (const name of Object.keys(event.modelUsage ?? {})) models.add(name)
        }
        for (const part of Array.isArray(event.message?.content) ? event.message.content : []) {
          if (part.type === 'tool_use') calls.set(part.id, { tool: part.name.replace('mcp__syntax__', ''), input: part.input, answer: '', refused: false })
          const call = part.type === 'tool_result' && calls.get(part.tool_use_id)
          if (call) Object.assign(call, { answer: typeof part.content === 'string' ? part.content : (part.content ?? []).map((c: { text?: string }) => c.text ?? '').join('\n'), refused: !!part.is_error })
        }
      }
    })
    const done = (why?: string) => {
      clearTimeout(stop)
      resolve({ text, calls: [...calls.values()], chat: { folder: chat.folder, session }, models: [...models], cost, seconds: Math.round((Date.now() - started) / 1000), failed: why })
    }
    child.on('error', error => done(String(error)))
    child.on('close', () => done(late ? `No answer in ${minutes} minutes.` : failed ?? (finished ? undefined : wrong || 'It stopped without an answer.')))
  })
}
