// Installed extensions in IndexedDB (spec 01 section 4.1, spec 03 section 6.2). One record per
// extension plus its files keyed by [revision, path]. Installing writes the new files and the
// record and removes the previous revision's unused files in the same transaction.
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
  install(pkg: SyntaxPackage, expected: InstallRecord | undefined): Promise<
    { ok: true; record: InstallRecord; unchanged: boolean } | { ok: false; record: InstallRecord | undefined }
  >
  setEnabled(id: string, enabled: boolean, revision?: string): Promise<{ record: InstallRecord | undefined; changed: boolean }>
  uninstall(id: string): Promise<InstallRecord | undefined>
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
  const deleteUnusedRevision = async (tx: IDBTransaction, record: InstallRecord) => {
    const all: InstallRecord[] = await result(tx.objectStore(INSTALLS).getAll())
    if (!all.some(install => install.revision === record.revision)) {
      const files = tx.objectStore(FILES)
      for (const path of record.paths) files.delete([record.revision, path])
    }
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
    async install(pkg, expected) {
      const tx = db.transaction([FILES, INSTALLS], 'readwrite')
      const committed = done(tx)
      void committed.catch(() => {})
      const installs = tx.objectStore(INSTALLS)
      const existing: InstallRecord | undefined = await result(installs.get(pkg.manifest.id))
      if (existing?.revision !== expected?.revision || existing?.enabled !== expected?.enabled) {
        await committed
        return { ok: false, record: existing }
      }
      if (existing?.revision === pkg.revision) {
        await committed
        return { ok: true, record: existing, unchanged: true }
      }
      const now = Date.now()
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
      const files = tx.objectStore(FILES)
      for (const [path, blob] of pkg.files) files.put(blob, [pkg.revision, path])
      installs.put(record)
      if (existing) await deleteUnusedRevision(tx, existing)
      await committed
      return { ok: true, record, unchanged: false }
    },
    async setEnabled(id, enabled, revision) {
      const tx = db.transaction(INSTALLS, 'readwrite')
      const committed = done(tx)
      void committed.catch(() => {})
      const store = tx.objectStore(INSTALLS)
      let record: InstallRecord | undefined = await result(store.get(id))
      const changed = !!record && record.enabled !== enabled && (revision === undefined || record.revision === revision)
      if (changed && record) {
        record = { ...record, enabled }
        store.put(record)
      }
      await committed
      return { record, changed }
    },
    async uninstall(id) {
      const tx = db.transaction([FILES, INSTALLS], 'readwrite')
      const committed = done(tx)
      void committed.catch(() => {})
      const installs = tx.objectStore(INSTALLS)
      const record: InstallRecord | undefined = await result(installs.get(id))
      if (record) {
        installs.delete(id)
        await deleteUnusedRevision(tx, record)
      }
      await committed
      return record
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
