// Whether the Create pop-up is open. A tiny store, so the top bar, Home and the
// Library can open it without knowing about each other or loading Create first.
import { useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'

export interface CreateSheetRequest {
  /** Which door opened it, for the logs. */
  from: string
  /** Where it opens: a pop-up page, or with an AI connected, the Create space's Your AI tab. */
  start: CreateStart
}

/** The pop-up's pages, for a person with no AI connected yet. */
export type CreatePage = 'make' | 'connect'
export type CreateStart = CreatePage | 'ai'

let current: CreateSheetRequest | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function openCreate(from: string, start: CreateStart = 'make'): void {
  current = { from, start }
  logInfo('create', 'create.opened', 'Opened Create.', { from, start })
  emit()
}

export function closeCreate(): void {
  if (current === null) return
  current = null
  emit()
}

export function useCreateSheet(): CreateSheetRequest | null {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null,
  )
}
