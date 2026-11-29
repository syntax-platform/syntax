// Keeps info-and-above events across reloads in IndexedDB (spec 08 section 6.4): 7 days or
// 50,000 events, pruned at start. Writes are batched; a storage failure never breaks logging,
// it only turns persistence off for the session.
import type { SyntaxEvent } from '@syntax/api'
import type { EventLog } from './event-log.ts'

const STORE = 'events'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const MAX_EVENTS = 50_000
const FLUSH_MS = 1000

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: 'id' })
      store.createIndex('time', 'time')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('The diagnostics database is blocked by another tab.'))
  })
}

async function prune(db: IDBDatabase, now: number) {
  const tx = db.transaction(STORE, 'readwrite')
  const index = tx.objectStore(STORE).index('time')
  const cutoff = new Date(now - MAX_AGE_MS).toISOString()
  // The store key is the event id, so old events are found through the time index.
  const old = await request(index.getAllKeys(IDBKeyRange.upperBound(cutoff, true)))
  for (const key of old) tx.objectStore(STORE).delete(key)
  const count = await request(tx.objectStore(STORE).count())
  if (count > MAX_EVENTS) {
    const extra = await request(index.getAllKeys(undefined, count - MAX_EVENTS))
    for (const key of extra) tx.objectStore(STORE).delete(key)
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export interface Persistence {
  /** Saved events from this and earlier sessions, oldest first. */
  load(limit?: number): Promise<SyntaxEvent[]>
  flush(): Promise<void>
}

export function persistEventLog(log: EventLog, databaseName: string, onFailure: (error: unknown) => void): Persistence {
  let pending = new Map<string, SyntaxEvent>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let failed = false
  const ready = openDatabase(databaseName).then(async db => {
    await prune(db, Date.now()).catch(() => undefined)
    return db
  })
  ready.catch(error => {
    failed = true
    onFailure(error)
  })

  const flush = async () => {
    timer = undefined
    if (failed || pending.size === 0) return
    const batch = [...pending.values()]
    pending = new Map()
    try {
      const db = await ready
      const tx = db.transaction(STORE, 'readwrite')
      for (const event of batch) tx.objectStore(STORE).put(event)
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } catch (error) {
      failed = true
      onFailure(error)
    }
  }

  log.subscribe(event => {
    if (failed || event.level === 'debug') return
    // A folded event is written again with its new count.
    pending.set(event.id, event)
    timer ??= setTimeout(() => void flush(), FLUSH_MS)
  })

  return {
    flush,
    async load(limit = 2000) {
      const db = await ready
      const tx = db.transaction(STORE, 'readonly')
      const all = await request(tx.objectStore(STORE).index('time').getAll())
      return all.slice(-limit)
    },
  }
}
