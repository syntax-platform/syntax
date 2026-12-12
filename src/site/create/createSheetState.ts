// Whether the Create pop-up is open, and with which words. A tiny store, so the top bar, Home and the
// Library can open it without knowing about each other or loading Create first.
import { useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'

export interface CreateSheetRequest {
  /** Words a door brought in, such as a Library search. Empty when the learner typed nothing. */
  topic: string
  /** Which door opened it, for the logs. */
  from: string
}

let current: CreateSheetRequest | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function openCreate(from: string, topic = ''): void {
  current = { topic: topic.trim(), from }
  logInfo('create', 'create.opened', 'Opened Create.', { from, words: current.topic.length })
  emit()
}

export function closeCreate(): void {
  if (current === null) return
  current = null
  emit()
}

/** A page under the pop-up leaves pastes to it, so one paste never makes two courses. */
export function isCreateOpen(): boolean {
  return current !== null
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
