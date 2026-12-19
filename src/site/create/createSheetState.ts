// Whether the Create pop-up is open, and with which words. A tiny store, so the top bar, Home and the
// Library can open it without knowing about each other or loading Create first.
import { useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'

export interface CreateSheetRequest {
  /** Words a door brought in, such as a Library search. Empty when the learner typed nothing. */
  topic: string
  /** Which door opened it, for the logs. */
  from: string
  /** The page it opens on: Make Your Own Lesson, How to Connect Your AI, or Connected AI. */
  start: CreatePage
}

export type CreatePage = 'make' | 'connect' | 'connected'

let current: CreateSheetRequest | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function openCreate(from: string, topic = '', start: CreatePage = 'make'): void {
  current = { topic: topic.trim(), from, start }
  logInfo('create', 'create.opened', 'Opened Create.', { from, start, words: current.topic.length })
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
