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
/** A pop-up to open once the page has moved, for a door that leaves its own page first (an old Create link). */
let pending: (CreateSheetRequest & { to: string }) | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function openCreate(from: string, start: CreateStart = 'make'): void {
  current = { from, start }
  logInfo('create', 'create.opened', 'Opened Create.', { from, start })
  emit()
}

/** Opens Create once the page has moved to `to`: moving otherwise closes it (CreateSheetHost). Call before navigating. */
export function openCreateAfterMove(from: string, start: CreateStart, to: string): void {
  pending = { from, start, to }
}

/** After a move: opens the pop-up a door asked for on this page, and says whether there was one. */
export function takePendingCreate(location: string): boolean {
  if (!pending || pending.to !== location) return false
  const { from, start } = pending
  pending = null
  openCreate(from, start)
  return true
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
