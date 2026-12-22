import type { CourseDoc } from '@syntax-platform/course'
import { ACTIONS, codeOf, type ActionName, type Maker } from '@syntax-platform/course/actions'

export interface ApiProblem {
  code?: string
  at: string
  message: string
  fix?: string
}

export type ApiCallResult =
  | { ok: true; status: number; answer: Record<string, unknown> }
  | { ok: false; status: number; code: string; error: string; problems?: ApiProblem[]; next?: string }

export interface RemoteCourse {
  id: string
  version: number
  course: CourseDoc
  status: 'draft' | 'published'
  listed: boolean
  publishedVersion: number | null
  maker: Maker | null
}

export interface ApiClientOptions {
  apiUrl: string
  fetchImpl?: typeof fetch
}

/**
 * Thin HTTP client that forwards Syntax actions to a running core course server (`/api/*`).
 * Keeps zero business logic or database access in `packages/mcp`.
 */
export class SyntaxApiClient {
  readonly baseUrl: string
  private readonly fetchImpl: typeof fetch

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.apiUrl.replace(/\/+$/, '')
    this.fetchImpl = options.fetchImpl ?? fetch
  }

  async callAction(
    name: ActionName,
    args: Record<string, unknown>,
    opts: { token?: string; runId?: string } = {},
  ): Promise<ApiCallResult> {
    const action = ACTIONS[name]
    const remaining: Record<string, unknown> = { ...args }
    const path = action.path.replace(/:(\w+)/g, (_, param: string) => {
      const val = remaining[param]
      delete remaining[param]
      return encodeURIComponent(val === undefined || val === null ? '' : String(val))
    })

    const url = new URL(`${this.baseUrl}${path}`)
    const headers: Record<string, string> = {}
    if (opts.token) headers.authorization = `Bearer ${opts.token}`
    if (opts.runId) headers['x-syntax-run'] = opts.runId

    let body: string | undefined
    if (action.method === 'GET') {
      for (const [key, val] of Object.entries(remaining)) {
        if (val !== undefined && val !== null) url.searchParams.set(key, String(val))
      }
    } else {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(remaining)
    }

    let res: Response
    try {
      res = await this.fetchImpl(url, { method: action.method, headers, body })
    } catch (error) {
      return {
        ok: false,
        status: 502,
        code: 'server_error',
        error: `Could not reach the Syntax server at ${this.baseUrl}: ${error instanceof Error ? error.message : String(error)}`,
      }
    }

    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: typeof payload?.code === 'string' ? payload.code : codeOf(res.status),
        error: typeof payload?.error === 'string' ? payload.error : `Syntax server returned HTTP ${res.status}.`,
        problems: Array.isArray(payload?.problems) ? (payload.problems as ApiProblem[]) : undefined,
        next: typeof payload?.next === 'string' ? payload.next : undefined,
      }
    }

    return { ok: true, status: res.status, answer: payload ?? {} }
  }

  async fetchCourse(courseId: string, token?: string): Promise<RemoteCourse | null> {
    const res = await this.callAction('read_course', { courseId }, { token })
    if (!res.ok) return null
    const data = res.answer
    if (!data.course || typeof data.course !== 'object') return null
    return {
      id: typeof data.id === 'string' ? data.id : courseId,
      version: typeof data.version === 'number' ? data.version : 1,
      course: data.course as CourseDoc,
      status: data.status === 'published' ? 'published' : 'draft',
      listed: Boolean(data.listed),
      publishedVersion: typeof data.publishedVersion === 'number' ? data.publishedVersion : null,
      maker: (data.maker as Maker | null | undefined) ?? null,
    }
  }

  async updateRunStatus(
    courseId: string,
    runId: string,
    status: 'finished' | 'stopped',
    token?: string,
  ): Promise<void> {
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (token) headers.authorization = `Bearer ${token}`
    await this.fetchImpl(
      `${this.baseUrl}/api/courses/${encodeURIComponent(courseId)}/runs/${encodeURIComponent(runId)}`,
      { method: 'PUT', headers, body: JSON.stringify({ status }) },
    ).catch(() => undefined)
  }

  async verifyToken(token: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/api/runs?status=working`, {
        method: 'GET',
        headers: { authorization: `Bearer ${token}` },
      })
      if (res.ok) return { ok: true }
      const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null
      return {
        ok: false,
        status: res.status,
        error: typeof payload?.error === 'string' ? payload.error : `Authentication failed with HTTP ${res.status}.`,
      }
    } catch (error) {
      return {
        ok: false,
        status: 502,
        error: `Could not reach the Syntax server at ${this.baseUrl}: ${error instanceof Error ? error.message : String(error)}`,
      }
    }
  }
}
