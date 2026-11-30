// Installed extensions in IndexedDB (spec 01 section 4.1, spec 03 section 6.2). One record per
// extension plus its files keyed by [revision, path]. Installing writes the new files and the
// record in one transaction, then removes the previous revision's files, so an install either
// lands completely or not at all.
import type { SyntaxManifest } from '@syntax/api'
import type { SyntaxPackage } from './package.ts'

export interface InstallRecord {
  id: SyntaxManifest['id']
  manifest: SyntaxManifest
  revision: string
  bytes: number
  paths: string[]
  enabled: boolean
  installedAt: number
  updatedAt: number
  source: 'file'
}

const VERSION = 1
const INSTALLS = 'installs'
const FILES = 'files'

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('The extension database transaction failed.'))
    tx.onabort = () => reject(tx.error ?? new Error('The extension database transaction was aborted.'))
  })
}

function result<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export interface ExtensionStorage {
  list(): Promise<InstallRecord[]>
  get(id: string): Promise<InstallRecord | undefined>
  /** Writes the package as the extension's current revision. Returns the record and whether it changed. */
  install(pkg: SyntaxPackage, now?: number): Promise<{ record: InstallRecord; unchanged: boolean }>
  setEnabled(id: string, enabled: boolean): Promise<void>
  uninstall(id: string): Promise<void>
  files(record: InstallRecord): Promise<Map<string, Blob>>
}

export function openExtensionStorage(name: string): Promise<ExtensionStorage> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(INSTALLS)) db.createObjectStore(INSTALLS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES)
    }
    req.onerror = () => reject(req.error ?? new Error('The extension database could not be opened.'))
    req.onblocked = () => reject(new Error('The extension database is blocked by another tab.'))
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(storageFor(db))
    }
  })
}

function storageFor(db: IDBDatabase): ExtensionStorage {
  const deleteRevision = async (revision: string) => {
    const tx = db.transaction(FILES, 'readwrite')
    tx.objectStore(FILES).delete(IDBKeyRange.bound([revision, ''], [revision, '￿']))
    await done(tx)
  }
  return {
    async list() {
      const tx = db.transaction(INSTALLS, 'readonly')
      const all = await result(tx.objectStore(INSTALLS).getAll() as IDBRequest<InstallRecord[]>)
      return all.sort((a, b) => a.installedAt - b.installedAt || a.id.localeCompare(b.id))
    },
    async get(id) {
      const tx = db.transaction(INSTALLS, 'readonly')
      return (await result(tx.objectStore(INSTALLS).get(id))) as InstallRecord | undefined
    },
    async install(pkg, now = Date.now()) {
      const existing = await this.get(pkg.manifest.id)
      if (existing?.revision === pkg.revision) {
        return { record: existing, unchanged: true }
      }
      const record: InstallRecord = {
        id: pkg.manifest.id,
        manifest: pkg.manifest,
        revision: pkg.revision,
        bytes: pkg.bytes,
        paths: [...pkg.files.keys()].sort(),
        enabled: existing?.enabled ?? true,
        installedAt: existing?.installedAt ?? now,
        updatedAt: now,
        source: 'file',
      }
      const tx = db.transaction([FILES, INSTALLS], 'readwrite')
      for (const [path, blob] of pkg.files) tx.objectStore(FILES).put(blob, [pkg.revision, path])
      tx.objectStore(INSTALLS).put(record)
      await done(tx)
      if (existing && existing.revision !== pkg.revision) await deleteRevision(existing.revision).catch(() => {})
      return { record, unchanged: false }
    },
    async setEnabled(id, enabled) {
      const tx = db.transaction(INSTALLS, 'readwrite')
      const store = tx.objectStore(INSTALLS)
      const req = store.get(id)
      req.onsuccess = () => {
        const record = req.result as InstallRecord | undefined
        if (record && record.enabled !== enabled) store.put({ ...record, enabled })
      }
      await done(tx)
    },
    async uninstall(id) {
      const record = await this.get(id)
      if (!record) return
      const tx = db.transaction([FILES, INSTALLS], 'readwrite')
      tx.objectStore(INSTALLS).delete(id)
      tx.objectStore(FILES).delete(IDBKeyRange.bound([record.revision, ''], [record.revision, '￿']))
      await done(tx)
    },
    async files(record) {
      const tx = db.transaction(FILES, 'readonly')
      const store = tx.objectStore(FILES)
      const out = new Map<string, Blob>()
      await Promise.all(record.paths.map(async path => {
        const blob = (await result(store.get([record.revision, path]))) as Blob | undefined
        if (blob) out.set(path, blob)
      }))
      return out
    },
  }
}
