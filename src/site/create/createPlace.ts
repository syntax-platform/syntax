// The addresses of Create. It is one page; each step and each tab of it has its own address, so all can be refreshed,
// linked and gone back from.

export const CONNECT_AIS = ['chatgpt', 'claude', 'claude-code', 'gemini'] as const
export type ConnectAi = (typeof CONNECT_AIS)[number]

export type CreatePlace =
  | { kind: 'home' }
  | { kind: 'courses' }
  | { kind: 'ai' }
  | { kind: 'connect'; ai: ConnectAi | null }
  | { kind: 'course'; id: string }
  | { kind: 'missing' }

/** Everything under Create but its workspace, which has the window to itself. */
export const CREATE_ADDRESS = /^\/create(\/(courses|ai|connect(\/[a-z-]+)?|course\/[^/]+))?$/

/** What someone without an account can see: what Create is for, and how an AI is connected. */
export const OPEN_TO_ALL = /^\/create(\/connect(\/[a-z-]+)?)?$/

export function parseCreateLocation(path: string): CreatePlace {
  const clean = (path.split('?')[0] || '/').replace(/\/+$/, '')
  const [, , second, third] = clean.split('/')
  if (!CREATE_ADDRESS.test(clean)) return { kind: 'missing' }
  if (!second) return { kind: 'home' }
  if (second === 'course') return { kind: 'course', id: safeDecode(third!) }
  if (second !== 'connect') return { kind: second as 'courses' | 'ai' }
  const ai = CONNECT_AIS.find(id => id === third) ?? null
  return third && !ai ? { kind: 'missing' } : { kind: 'connect', ai }
}

export const connectPath = (ai?: ConnectAi | null) => `/create/connect${ai ? `/${ai}` : ''}`

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
