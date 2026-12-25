// One course, made the way a person gets one: a real course server, a real sign-in, a real AI with our MCP and one request.
import type { CourseDoc } from '@syntax-platform/course'
import type { setupHttp } from '../test/mcp/setup.ts'
import { ask, type Asked, type Call, type Tokens } from './ai.ts'
import type { Brief } from './briefs.ts'

export interface Made { course: CourseDoc | null; said: string; calls: Call[]; asked: number; refused: number; dollars: number; seconds: number; /** Missing in courses made before 25 December. */ tokens?: Tokens }

export async function make(server: Awaited<ReturnType<typeof setupHttp>>, brief: Brief, how: Pick<Asked, 'model' | 'effort' | 'cli'> & { channel: string; app: string }): Promise<Made> {
  const user = `user_${brief.id}`
  const { tokens: key } = await server.connect(user, how.app, { channel: how.channel })
  const courses = async () => (await server.call('GET', '/api/courses', user)).body.courses ?? []
  const answers = [...brief.says ?? ['Just start.']]
  const { text, calls, cost, tokens, seconds, turns } = await ask({
    prompt: brief.asks, model: how.model, effort: how.effort, cli: how.cli, mcp: { url: `${server.base}/mcp`, token: key.access_token },
    // An AI that stops with no course made has asked something, and the learner answers it.
    next: async () => (await courses()).length ? undefined : answers.shift(),
  })
  const [first] = await courses()
  const course = first ? (await server.call('GET', `/api/courses/${first.id}`, user)).body.course : null
  return { course, said: text, calls, asked: turns - 1, refused: calls.filter(call => call.refused).length, dollars: cost, tokens, seconds }
}
