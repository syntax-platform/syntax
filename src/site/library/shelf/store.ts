// The shelf, the class copies and the school copies on this device (data-today-and-needed.md, 3.2). Each is one
// key under `syntax.library.`, so a backup takes it, clearing account data clears it, and the demo puts it aside.
// Saved text that cannot be read is put aside and the list starts again empty, with a log line; nothing throws.
import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { logWarn } from '../../core/log'
import { setAside } from '../../core/storage/setAside'
import { ClassDoc, School, Shelf, emptyShelf } from './model'

export const SHELF_KEY = 'syntax.library.shelf.v1'
export const CLASSES_KEY = 'syntax.library.classes.v1'
export const SCHOOLS_KEY = 'syntax.library.schools.v1'
export const SHELF_EVENT = 'syntax:shelf-changed'

/** Every key this file keeps, for the demo's list of what it puts aside. */
export const SHELF_KEYS = [SHELF_KEY, CLASSES_KEY, SCHOOLS_KEY] as const

export interface DeviceShelf {
  shelf: Shelf
  classes: ReadonlyMap<string, ClassDoc>
  schools: ReadonlyMap<string, School>
}

const ClassCopies = z.record(z.string(), ClassDoc)
const SchoolCopies = z.record(z.string(), School)

function readKey<T>(key: string, shape: z.ZodType<T>, empty: T): T {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return empty
  }
  if (raw === null) return empty
  try {
    const checked = shape.safeParse(JSON.parse(raw))
    if (checked.success) return checked.data
  } catch {
    // Not JSON: set aside below, like text that does not match.
  }
  logWarn('library', 'library.store_unreadable', 'Your classes on this device could not be read. They were kept aside.', { key })
  setAside(key)
  return empty
}

let snapshot: DeviceShelf | null = null

function read(): DeviceShelf {
  return {
    shelf: readKey(SHELF_KEY, Shelf, emptyShelf()),
    classes: new Map(Object.entries(readKey(CLASSES_KEY, ClassCopies, {}))),
    schools: new Map(Object.entries(readKey(SCHOOLS_KEY, SchoolCopies, {}))),
  }
}

/** What this device holds now. The same object until something is saved, so screens re-draw only on a change. */
export function readDeviceShelf(): DeviceShelf {
  snapshot ??= read()
  return snapshot
}

function changed(): void {
  snapshot = null
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SHELF_EVENT))
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (error) {
    logWarn('library', 'library.store_full', 'This browser would not save your classes. Free some space, or download a backup.', {
      key,
      reason: error instanceof Error ? error.name : String(error),
    })
    return false
  }
}

/** Saves the shelf. False when the browser refused, which the caller says to the person. */
export function saveShelf(next: Shelf): boolean {
  const ok = write(SHELF_KEY, Shelf.parse(next))
  changed()
  return ok
}

/** Saves class copies, replacing those with the same id. */
export function saveClassCopies(docs: readonly ClassDoc[]): boolean {
  const all = Object.fromEntries(readDeviceShelf().classes)
  for (const doc of docs) all[doc.id] = ClassDoc.parse(doc)
  const ok = write(CLASSES_KEY, all)
  changed()
  return ok
}

/** Saves school copies, replacing those with the same id. */
export function saveSchoolCopies(list: readonly School[]): boolean {
  const all = Object.fromEntries(readDeviceShelf().schools)
  for (const school of list) all[school.id] = School.parse(school)
  const ok = write(SCHOOLS_KEY, all)
  changed()
  return ok
}

// Another tab, a backup put back, clearing account data or the demo starting can all change the keys underneath.
// The names are CLOUD_SYNC_APPLIED_EVENT (core/sync/clerkSync.ts) and DEMO_CHANGED_EVENT (account/accountState.ts),
// written out because accountState imports this file's keys.
const OUTSIDE_EVENTS = ['syntax:cloud-sync-applied', 'syntax:demo-changed'] as const

function forget(): void {
  snapshot = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === null || (SHELF_KEYS as readonly string[]).includes(event.key)) forget()
  })
  for (const name of OUTSIDE_EVENTS) window.addEventListener(name, forget)
}

function subscribe(onChange: () => void): () => void {
  const names = [SHELF_EVENT, 'storage', ...OUTSIDE_EVENTS]
  for (const name of names) window.addEventListener(name, onChange)
  return () => {
    for (const name of names) window.removeEventListener(name, onChange)
  }
}

const EMPTY: DeviceShelf = { shelf: emptyShelf(), classes: new Map(), schools: new Map() }

export function useDeviceShelf(): DeviceShelf {
  return useSyncExternalStore(subscribe, readDeviceShelf, () => EMPTY)
}
