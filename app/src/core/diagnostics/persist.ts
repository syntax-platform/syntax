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
    let settled = false
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: 'id' })
      store.createIndex('time', 'time')
    }
    req.onsuccess = () => {
      const db = req.result
      if (settled) {
        // The open was already given up as blocked; do not keep a connection nobody uses.
        db.close()
        return
      }
      settled = true
      // Let another tab upgrade the database instead of blocking it forever.
      db.onversionchange = () => db.close()
      resolve(db)
    }
    req.onerror = () => {
      settled = true
      reject(req.error)
    }
    req.onblocked = () => {
      if (settled) return
      settled = true
      reject(new Error('The diagnostics database is blocked by another tab.'))
    }
  })
}

/**
 * Deletes events older than 7 days, then the oldest beyond 50,000. Every request is queued from
 * an IndexedDB callback inside one transaction, whose completion and abort are handled from the
 * start, so the transaction can never stay pending.
 */
function prune(db: IDBDatabase, now: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Pruning diagnostics failed.'))
    tx.onabort = () => reject(tx.error ?? new Error('Pruning diagnostics was aborted.'))
    const store = tx.objectStore(STORE)
    const index = store.index('time')
    const cutoff = new Date(now - MAX_AGE_MS).toISOString()
    // The store key is the event id, so old events are found through the time index.
    const old = index.getAllKeys(IDBKeyRange.upperBound(cutoff, true))
    old.onsuccess = () => {
      for (const key of old.result) store.delete(key)
      const count = store.count()
      count.onsuccess = () => {
        if (count.result <= MAX_EVENTS) return
        const extra = index.getAllKeys(undefined, count.result - MAX_EVENTS)
        extra.onsuccess = () => {
          for (const key of extra.result) store.delete(key)
        }
      }
    }
  })
}

export interface Persistence {
  /** Saved events from this and earlier sessions, oldest first. */
  load(limit?: number): Promise<SyntaxEvent[]>
  flush(): Promise<void>
}

export function persistEventLog(
  log: EventLog,
  databaseName: string,
  onFailure: (error: unknown) => void,
  onPruneFailure: (error: unknown) => void = () => {},
): Persistence {
  let pending = new Map<string, SyntaxEvent>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let failed = false
  const ready = openDatabase(databaseName).then(async db => {
    // A failed prune is reported, but saving new events carries on.
    await prune(db, Date.now()).catch(onPruneFailure)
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
