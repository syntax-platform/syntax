import { strFromU8, unzipSync } from 'fflate'
import { logInfo, logWarn } from '../log'
import type { ExtensionDependencyMap } from './dependencies'

export const INSTALLED_EXTENSIONS_STORAGE_KEY = 'syntax.extensions.installed.v1'
export const EXT_CACHE_NAME = 'syntax-ext-v1'
const IDB_NAME = 'syntax-ext-packages-v1'
const IDB_STORE = 'packages'

export interface ExtensionManifest {
  id: string
  name: string
  version: string
  entry: string
  styles?: string[]
  requires?: ExtensionDependencyMap
  recommends?: ExtensionDependencyMap
  build?: string
  kitVersion?: string
}

export interface InstalledExtensionRecord {
  id: string
  name: string
  version: string
  source: 'package' | 'url'
  storageMode: 'sw-cache' | 'blob' | 'url'
  baseUrl: string
  entry: string
  styles: string[]
  requires?: ExtensionDependencyMap
  recommends?: ExtensionDependencyMap
  build?: string
  kitVersion?: string
  enabled: boolean
  installedAt: string
}

const memoryPackages = new Map<string, Record<string, Uint8Array>>()

function packageKey(id: string, version: string): string {
  return `${id}@${version}`
}

function getLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined
  } catch {
    return undefined
  }
}

export function listInstalledExtensions(): InstalledExtensionRecord[] {
  const store = getLocalStorage()
  if (!store) return []
  try {
    const raw = store.getItem(INSTALLED_EXTENSIONS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as InstalledExtensionRecord[]) : []
  } catch {
    return []
  }
}

function writeInstalledExtensions(records: readonly InstalledExtensionRecord[]): void {
  const store = getLocalStorage()
  if (!store) return
  try {
    store.setItem(INSTALLED_EXTENSIONS_STORAGE_KEY, JSON.stringify(records))
  } catch {
    // Ignore storage quota errors.
  }
}

export function upsertInstalledExtension(record: InstalledExtensionRecord): void {
  const existing = listInstalledExtensions().filter(r => r.id !== record.id)
  existing.push(record)
  writeInstalledExtensions(existing)
}

export function setInstalledExtensionEnabled(id: string, enabled: boolean): void {
  const records = listInstalledExtensions().map(r =>
    r.id === id ? { ...r, enabled } : r,
  )
  writeInstalledExtensions(records)
}

export function clearInstalledExtensionsStore(): void {
  memoryPackages.clear()
  const store = getLocalStorage()
  try {
    store?.removeItem(INSTALLED_EXTENSIONS_STORAGE_KEY)
  } catch {
    // Ignore.
  }
}

function guessMimeType(filePath: string): string {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'text/javascript; charset=utf-8'
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8'
  if (lower.endsWith('.json') || lower.endsWith('.map')) return 'application/json; charset=utf-8'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.woff2')) return 'font/woff2'
  if (lower.endsWith('.woff')) return 'font/woff'
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text/plain; charset=utf-8'
  return 'application/octet-stream'
}

function normalizeZipFiles(raw: Record<string, Uint8Array>): Record<string, Uint8Array> {
  const cleaned: Record<string, Uint8Array> = {}
  for (const [key, bytes] of Object.entries(raw)) {
    const norm = key.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')
    if (!norm || norm.endsWith('/')) continue
    cleaned[norm] = bytes
  }
  if ('extension.json' in cleaned) return cleaned

  // Handle zips wrapped in one top-level folder.
  const manifestKey = Object.keys(cleaned).find(k => k.endsWith('/extension.json'))
  if (manifestKey) {
    const prefix = manifestKey.slice(0, manifestKey.length - 'extension.json'.length)
    const stripped: Record<string, Uint8Array> = {}
    for (const [k, v] of Object.entries(cleaned)) {
      if (k.startsWith(prefix)) {
        stripped[k.slice(prefix.length)] = v
      }
    }
    return stripped
  }
  return cleaned
}

export function validateExtensionManifest(raw: unknown): ExtensionManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('extension.json must be a JSON object.')
  }
  const obj = raw as Record<string, unknown>
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error('extension.json is missing a valid "id".')
  }
  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    throw new Error('extension.json is missing a valid "name".')
  }
  if (typeof obj.version !== 'string' || !obj.version.trim()) {
    throw new Error('extension.json is missing a valid "version".')
  }
  if (typeof obj.entry !== 'string' || !obj.entry.trim()) {
    throw new Error('extension.json is missing a valid "entry" file path.')
  }

  const styles = Array.isArray(obj.styles)
    ? obj.styles.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : []

  const requires =
    obj.requires && typeof obj.requires === 'object'
      ? (obj.requires as ExtensionDependencyMap)
      : undefined
  const recommends =
    obj.recommends && typeof obj.recommends === 'object'
      ? (obj.recommends as ExtensionDependencyMap)
      : undefined

  return {
    id: obj.id.trim(),
    name: obj.name.trim(),
    version: obj.version.trim(),
    entry: obj.entry.trim().replace(/^\.\//, ''),
    styles: styles.map(s => s.replace(/^\.\//, '')),
    ...(requires ? { requires } : {}),
    ...(recommends ? { recommends } : {}),
    ...(typeof obj.build === 'string' ? { build: obj.build } : {}),
    ...(typeof obj.kitVersion === 'string' ? { kitVersion: obj.kitVersion } : {}),
  }
}

export function canUseServiceWorkerCache(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof caches !== 'undefined' &&
    (window.isSecureContext ?? false)
  )
}

let swReadyPromise: Promise<boolean> | null = null

export async function ensureExtensionServiceWorker(): Promise<boolean> {
  if (!canUseServiceWorkerCache()) return false
  if (navigator.serviceWorker.controller) return true
  if (swReadyPromise) return swReadyPromise

  swReadyPromise = (async () => {
    try {
      const swUrl = new URL('ext-sw.js', document.baseURI).href
      const scopeUrl = new URL('./', document.baseURI).href
      const reg = await navigator.serviceWorker.register(swUrl, { scope: scopeUrl })

      const active =
        reg.active ??
        (await new Promise<ServiceWorker | null>(resolve => {
          const worker = reg.installing ?? reg.waiting
          if (!worker) return resolve(reg.active)
          const timer = setTimeout(() => resolve(reg.active), 4000)
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated') {
              clearTimeout(timer)
              resolve(worker)
            }
          })
        }))

      if (!active) return false
      if (navigator.serviceWorker.controller) return true

      // Ask the worker to claim this client (handles first visit and hard reload).
      await new Promise<void>(resolve => {
        const timer = setTimeout(() => resolve(), 2500)
        const channel = new MessageChannel()
        channel.port1.onmessage = () => {
          clearTimeout(timer)
          resolve()
        }
        active.postMessage({ type: 'SYNTAX_EXT_CLAIM' }, [channel.port2])
      })

      return Boolean(navigator.serviceWorker.controller)
    } catch (err) {
      logWarn('extensions', 'extension.sw_unavailable', 'Extension service worker unavailable; using blob fallback.', {
        cause: err instanceof Error ? err.message : String(err),
      })
      return false
    } finally {
      swReadyPromise = null
    }
  })()

  return swReadyPromise
}

function openPackageDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(IDB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function saveBlobPackage(
  id: string,
  version: string,
  files: Record<string, Uint8Array>,
): Promise<void> {
  const key = packageKey(id, version)
  memoryPackages.set(key, files)
  const db = await openPackageDb()
  if (!db) return
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).put(files, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function readBlobPackage(
  id: string,
  version: string,
): Promise<Record<string, Uint8Array> | null> {
  const key = packageKey(id, version)
  const mem = memoryPackages.get(key)
  if (mem) return mem
  const db = await openPackageDb()
  if (!db) return null
  return new Promise(resolve => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly')
      const req = tx.objectStore(IDB_STORE).get(key)
      req.onsuccess = () => {
        const val = req.result as Record<string, Uint8Array> | undefined
        if (val) memoryPackages.set(key, val)
        resolve(val ?? null)
      }
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function deleteBlobPackage(id: string, version: string): Promise<void> {
  const key = packageKey(id, version)
  memoryPackages.delete(key)
  const db = await openPackageDb()
  if (!db) return
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export function unpackSyntaxArchive(bytes: Uint8Array | ArrayBuffer): {
  manifest: ExtensionManifest
  files: Record<string, Uint8Array>
} {
  const rawBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let unzipped: Record<string, Uint8Array>
  try {
    unzipped = unzipSync(rawBytes)
  } catch (err) {
    throw new Error(
      `Could not unpack .syntax archive (${err instanceof Error ? err.message : 'invalid zip'}).`,
    )
  }

  const files = normalizeZipFiles(unzipped)
  const manifestBytes = files['extension.json']
  if (!manifestBytes) {
    throw new Error('The .syntax package is missing extension.json.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(strFromU8(manifestBytes))
  } catch {
    throw new Error('extension.json inside the .syntax package is not valid JSON.')
  }

  const manifest = validateExtensionManifest(parsed)
  if (!(manifest.entry in files)) {
    throw new Error(
      `extension.json points to "${manifest.entry}", which is missing from the .syntax package.`,
    )
  }

  return { manifest, files }
}

export async function installSyntaxPackage(
  bytes: Uint8Array | ArrayBuffer,
): Promise<InstalledExtensionRecord> {
  const { manifest, files } = unpackSyntaxArchive(bytes)
  const useSw = await ensureExtensionServiceWorker()

  let storageMode: 'sw-cache' | 'blob' = 'blob'
  let baseUrl = ''

  if (useSw) {
    const base = new URL(
      `ext/${encodeURIComponent(manifest.id)}/${encodeURIComponent(manifest.version)}/`,
      document.baseURI,
    ).href
    const cache = await caches.open(EXT_CACHE_NAME)
    await Promise.all(
      Object.entries(files).map(async ([filePath, fileBytes]) => {
        const fileUrl = new URL(filePath, base).href
        const copy = new Uint8Array(fileBytes.byteLength)
        copy.set(fileBytes)
        const response = new Response(copy, {
          status: 200,
          headers: {
            'Content-Type': guessMimeType(filePath),
            'Cache-Control': 'no-cache',
          },
        })
        await cache.put(fileUrl, response)
      }),
    )
    storageMode = 'sw-cache'
    baseUrl = base
  } else {
    await saveBlobPackage(manifest.id, manifest.version, files)
    storageMode = 'blob'
  }

  const record: InstalledExtensionRecord = {
    id: manifest.id,
    name: manifest.name,
    version: manifest.version,
    source: 'package',
    storageMode,
    baseUrl,
    entry: manifest.entry,
    styles: manifest.styles ?? [],
    ...(manifest.requires ? { requires: manifest.requires } : {}),
    ...(manifest.recommends ? { recommends: manifest.recommends } : {}),
    ...(manifest.build ? { build: manifest.build } : {}),
    ...(manifest.kitVersion ? { kitVersion: manifest.kitVersion } : {}),
    enabled: true,
    installedAt: new Date().toISOString(),
  }

  upsertInstalledExtension(record)
  logInfo('extensions', 'extension.installed', `Installed "${manifest.name}" (${manifest.version}).`, {
    extensionId: manifest.id,
    name: manifest.name,
    version: manifest.version,
    storageMode,
  })
  return record
}

export async function removeInstalledExtension(id: string): Promise<void> {
  const existing = listInstalledExtensions()
  const target = existing.find(r => r.id === id)
  writeInstalledExtensions(existing.filter(r => r.id !== id))

  if (!target) return

  if (target.storageMode === 'sw-cache' && typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(EXT_CACHE_NAME)
      const keys = await cache.keys()
      const prefix = target.baseUrl
      await Promise.all(
        keys.filter(req => req.url.startsWith(prefix)).map(req => cache.delete(req)),
      )
    } catch {
      // Ignore cache cleanup errors.
    }
  } else if (target.storageMode === 'blob') {
    await deleteBlobPackage(target.id, target.version)
  }
}
