// Where Create's Back goes: the last screen that was not Create.

const KEY = 'syntax.create.return'

export interface CreateReturn {
  path: string
  label: string
}

let memory: CreateReturn | null = null

export function rememberCreateReturn(path: string, label: string): void {
  if (!path || path.startsWith('/create')) return
  const next = { path, label: label.trim() || 'Home' }
  memory = next
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // The in-memory copy still works for this tab.
  }
}

export function readCreateReturn(): CreateReturn {
  if (memory) return memory
  if (typeof sessionStorage !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CreateReturn>
        if (typeof parsed.path === 'string' && parsed.path.startsWith('/') && typeof parsed.label === 'string') {
          memory = { path: parsed.path, label: parsed.label }
          return memory
        }
      }
    } catch {
      // A broken note falls back to Home.
    }
  }
  return { path: '/', label: 'Home' }
}
