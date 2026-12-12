// What the New screen just did, so Waiting can say if the copy or the new tab failed.

const KEY = 'syntax.create.handoff'

export interface CreateHandoff {
  draftId: string
  copied: boolean
  blocked: boolean
  message: string
}

let memory: CreateHandoff | null = null

export function writeHandoff(handoff: CreateHandoff): void {
  memory = handoff
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(KEY, JSON.stringify(handoff))
  } catch {
    // The in-memory copy is enough until they leave the tab.
  }
}

export function peekHandoff(draftId: string): CreateHandoff | null {
  const current = memory ?? readStored()
  if (!current || current.draftId !== draftId) return null
  return current
}

export function clearHandoff(): void {
  memory = null
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Already gone.
  }
}

function readStored(): CreateHandoff | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CreateHandoff>
    if (
      typeof parsed.draftId !== 'string' ||
      typeof parsed.copied !== 'boolean' ||
      typeof parsed.blocked !== 'boolean' ||
      typeof parsed.message !== 'string'
    ) {
      return null
    }
    memory = {
      draftId: parsed.draftId,
      copied: parsed.copied,
      blocked: parsed.blocked,
      message: parsed.message,
    }
    return memory
  } catch {
    return null
  }
}
