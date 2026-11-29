import { channelStateKey } from '../../core/channelState'
import type { ModPackage } from './package'

export const modScope = new URL(import.meta.env.BASE_URL, location.href)
export const modDatabase = 'syntax.mod-v3:' + modScope.pathname
const installsKey = channelStateKey('install:')
const dataKey = channelStateKey('data:')

export interface ModInstall extends ModPackage {
  revision: string
  enabled: boolean
  failure?: string
}

let connection: Promise<IDBDatabase> | undefined
function connect() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(modDatabase, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('records')
      request.result.createObjectStore('assets')
    }
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close()
        connection = undefined
      }
      resolve(request.result)
    }
    request.onerror = () => {
      connection = undefined
      reject(request.error)
    }
  })
  return connection
}

async function transaction<T>(
  names: string[], mode: IDBTransactionMode,
  run: (tx: IDBTransaction, result: (value: T) => void) => void,
): Promise<T> {
  const db = await connect()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(names, mode)
    let value: T
    try {
      run(tx, next => { value = next })
    } catch (error) {
      tx.abort()
      reject(error)
    }
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(tx.error ?? new Error('Mod storage transaction aborted.'))
  })
}

const assetRange = (revision: string) => IDBKeyRange.bound([revision, ''], [revision, '\uffff'])

const prefixRange = (prefix: string) => IDBKeyRange.bound(prefix, prefix + '\uffff')

export function listInstalls() {
  return transaction<ModInstall[]>(['records', 'assets'], 'readonly', (tx, result) => {
    const records = tx.objectStore('records')
    const assets = tx.objectStore('assets')
    const entries = records.getAll(prefixRange(installsKey))
    entries.onsuccess = () => {
      const list: ModInstall[] = entries.result
      result(list)
      for (const install of list) {
        const request = assets.getAll(assetRange(install.revision))
        request.onsuccess = () => { install.files = new Map(request.result.map(({ path, blob }) => [path, blob])) }
      }
    }
  })
}

export function putInstall(record: ModInstall, previousRevision?: string) {
  return transaction<void>(['records', 'assets'], 'readwrite', tx => {
    const records = tx.objectStore('records')
    const assets = tx.objectStore('assets')
    const key = installsKey + record.manifest.id
    const get = records.get(key)
    get.onsuccess = () => {
      if (get.result?.revision !== previousRevision) {
        tx.abort()
        return
      }
      const { files: _files, ...metadata } = record
      records.put(metadata, key)
      if (previousRevision && previousRevision !== record.revision) assets.delete(assetRange(previousRevision))
    }
  })
}

export function stageAssets(record: ModInstall) {
  return transaction<void>(['assets'], 'readwrite', tx => {
    const assets = tx.objectStore('assets')
    for (const [path, blob] of record.files) assets.put({ path, blob }, [record.revision, path])
  })
}

export function discardAssets(revision: string) {
  return transaction<void>(['assets'], 'readwrite', tx => {
    tx.objectStore('assets').delete(assetRange(revision))
  })
}

export function deleteInstall(record: ModInstall) {
  return transaction<void>(['records', 'assets'], 'readwrite', tx => {
    const records = tx.objectStore('records')
    const key = installsKey + record.manifest.id
    const get = records.get(key)
    get.onsuccess = () => {
      if (get.result?.revision !== record.revision) {
        tx.abort()
        return
      }
      records.delete(key)
      tx.objectStore('assets').delete(assetRange(record.revision))
    }
  })
}

export function modData(id: string) {
  const prefix = dataKey + id + ':'
  return {
    get<T>(key = 'default') {
      return transaction<T | undefined>(['records'], 'readonly', (tx, result) => {
        const req = tx.objectStore('records').get(prefix + key)
        req.onsuccess = () => result(req.result)
      })
    },
    set<T>(value: T, key = 'default') {
      return transaction<void>(['records'], 'readwrite', tx => { tx.objectStore('records').put(value, prefix + key) })
    },
    delete(key = 'default') {
      return transaction<void>(['records'], 'readwrite', tx => { tx.objectStore('records').delete(prefix + key) })
    },
    clear() {
      return transaction<void>(['records'], 'readwrite', tx => { tx.objectStore('records').delete(prefixRange(prefix)) })
    },
  }
}

/** Clears this app channel, alongside other workspace state during a Dev reset. */
export function clearModChannel() {
  return transaction<void>(['records', 'assets'], 'readwrite', tx => {
    const records = tx.objectStore('records')
    const assets = tx.objectStore('assets')
    const request = records.getAll(prefixRange(installsKey))
    request.onsuccess = () => {
      for (const record of request.result as Omit<ModInstall, 'files'>[]) assets.delete(assetRange(record.revision))
      records.delete(prefixRange(installsKey))
      records.delete(prefixRange(dataKey))
    }
  })
}
