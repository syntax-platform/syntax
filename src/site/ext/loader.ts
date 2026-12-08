import { strFromU8 } from 'fflate'
import { logInfo } from '../log'
import {
  getModSystemSnapshot,
  isModQuarantined,
  reportModLoadFailure,
} from '../slots/registry'
import {
  resolveExtensionDependencies,
  type DependencyIssue,
} from './dependencies'
import {
  ensureExtensionServiceWorker,
  listInstalledExtensions,
  readBlobPackage,
  upsertInstalledExtension,
  validateExtensionManifest,
  type ExtensionManifest,
  type InstalledExtensionRecord,
} from './packageStore'
import {
  activateExtension,
  isValidExtensionDefinition,
  resetExtensionRegistry,
  type ExtensionDefinition,
} from './registry'

export type ModuleImporter = (url: string) => Promise<Record<string, unknown>>

const defaultImporter: ModuleImporter = (url: string) => import(/* @vite-ignore */ url)

function addStylesheetLink(href: string, extId: string): Promise<() => void> {
  if (typeof document === 'undefined') return Promise.resolve(() => {})
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.dataset.extensionStyle = extId
    link.onload = () => resolve(() => link.remove())
    link.onerror = () => {
      link.remove()
      reject(new Error(`Could not load stylesheet "${href}".`))
    }
    document.head.appendChild(link)
  })
}

function addInlineStyle(cssText: string, extId: string): () => void {
  if (typeof document === 'undefined') return () => {}
  const style = document.createElement('style')
  style.dataset.extensionStyle = extId
  style.textContent = cssText
  document.head.appendChild(style)
  return () => style.remove()
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message
  if (typeof err === 'string' && err.trim()) return err
  return 'Unexpected error'
}

export interface LoadedExtensionHandle {
  id: string
  name: string
  version: string
  unload: () => void
}

export async function fetchManifestFromUrl(baseUrl: string): Promise<{
  base: string
  manifest: ExtensionManifest
}> {
  const base = new URL(
    baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`,
    typeof document !== 'undefined' ? document.baseURI : 'http://localhost/',
  ).href
  const manifestUrl = new URL('extension.json', base).href
  const res = await fetch(manifestUrl, { cache: 'no-cache' })
  if (!res.ok) {
    throw new Error(`Could not fetch extension.json (HTTP ${res.status}).`)
  }
  const raw = await res.json()
  return { base, manifest: validateExtensionManifest(raw) }
}

export async function installExtensionFromUrl(
  url: string,
  importer: ModuleImporter = defaultImporter,
): Promise<InstalledExtensionRecord> {
  const trimmed = url.trim()
  if (/\.m?js(\?|#|$)/i.test(trimmed)) {
    const resolved = new URL(
      trimmed,
      typeof document !== 'undefined' ? document.baseURI : 'http://localhost/',
    ).href
    const mod = await importer(resolved)
    const def = mod.default
    if (!isValidExtensionDefinition(def)) {
      throw new Error(`"${resolved}" did not export a valid defineExtension(...) default export.`)
    }
    const base = resolved.slice(0, resolved.lastIndexOf('/') + 1)
    const entry = resolved.slice(base.length)
    const record: InstalledExtensionRecord = {
      id: def.id,
      name: def.name,
      version: def.version,
      source: 'url',
      storageMode: 'url',
      baseUrl: base,
      entry,
      styles: [],
      ...(def.requires ? { requires: def.requires } : {}),
      ...(def.recommends ? { recommends: def.recommends } : {}),
      enabled: true,
      installedAt: new Date().toISOString(),
    }
    upsertInstalledExtension(record)
    return record
  }

  const { base, manifest } = await fetchManifestFromUrl(trimmed)
  const record: InstalledExtensionRecord = {
    id: manifest.id,
    name: manifest.name,
    version: manifest.version,
    source: 'url',
    storageMode: 'url',
    baseUrl: base,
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
  return record
}

export async function loadExtensionFromUrl(
  url: string,
  importer: ModuleImporter = defaultImporter,
): Promise<LoadedExtensionHandle> {
  const trimmed = url.trim()
  const styleDisposers: Array<() => void> = []

  try {
    let entryUrl: string
    if (/\.m?js(\?|#|$)/i.test(trimmed)) {
      entryUrl = new URL(
        trimmed,
        typeof document !== 'undefined' ? document.baseURI : 'http://localhost/',
      ).href
    } else {
      const { base, manifest } = await fetchManifestFromUrl(trimmed)
      for (const s of manifest.styles ?? []) {
        styleDisposers.push(await addStylesheetLink(new URL(s, base).href, manifest.id))
      }
      entryUrl = new URL(manifest.entry, base).href
    }

    const mod = await importer(entryUrl)
    const def = mod.default
    if (!isValidExtensionDefinition(def)) {
      throw new Error(`Module "${entryUrl}" has no valid defineExtension(...) default export.`)
    }

    const res = await activateExtension(def, styleDisposers)
    if (!res.ok) {
      throw new Error(res.error ?? 'Extension failed to start.')
    }
    return {
      id: def.id,
      name: def.name,
      version: def.version,
      unload: res.unload,
    }
  } catch (err) {
    for (const d of styleDisposers) d()
    throw err
  }
}

async function loadInstalledRecord(
  record: InstalledExtensionRecord,
  importer: ModuleImporter,
): Promise<boolean> {
  const disposers: Array<() => void> = []

  try {
    let entryUrl: string

    if (record.storageMode === 'sw-cache') {
      const swReady = await ensureExtensionServiceWorker()
      if (!swReady) {
        throw new Error('The extension service worker is not active in this browser context.')
      }
      for (const stylePath of record.styles) {
        disposers.push(await addStylesheetLink(new URL(stylePath, record.baseUrl).href, record.id))
      }
      entryUrl = new URL(record.entry, record.baseUrl).href
    } else if (record.storageMode === 'blob') {
      const files = await readBlobPackage(record.id, record.version)
      if (!files) {
        throw new Error('Stored package files were not found. Reinstall this extension.')
      }
      for (const stylePath of record.styles) {
        const cssBytes = files[stylePath]
        if (cssBytes) {
          disposers.push(addInlineStyle(strFromU8(cssBytes), record.id))
        }
      }
      const entryBytes = files[record.entry]
      if (!entryBytes) {
        throw new Error(`Entry file "${record.entry}" is missing from the stored package.`)
      }
      const copy = new Uint8Array(entryBytes.byteLength)
      copy.set(entryBytes)
      const blobUrl = URL.createObjectURL(new Blob([copy], { type: 'text/javascript' }))
      disposers.push(() => URL.revokeObjectURL(blobUrl))
      entryUrl = blobUrl
    } else {
      for (const stylePath of record.styles) {
        disposers.push(await addStylesheetLink(new URL(stylePath, record.baseUrl).href, record.id))
      }
      entryUrl = new URL(record.entry, record.baseUrl).href
    }

    const mod = await importer(entryUrl)
    const def: ExtensionDefinition | unknown = mod.default
    if (!isValidExtensionDefinition(def)) {
      throw new Error('Extension entry did not export a valid defineExtension(...) object.')
    }

    const activated = await activateExtension(def, disposers)
    return activated.ok
  } catch (err) {
    for (const d of disposers) {
      try {
        d()
      } catch {
        // Ignore cleanup errors.
      }
    }
    const cause = formatError(err)
    reportModLoadFailure({
      modId: record.id,
      modName: record.name,
      modVersion: record.version,
      kind: 'load-error',
      step: 'load',
      cause,
      message: `${record.name} (${record.version}) could not load (${cause}) and was turned off.`,
      nextStep: `Reinstall or remove ${record.name}.`,
    })
    return false
  }
}

export interface BootExtensionsResult {
  skippedSafeMode: boolean
  loadedIds: string[]
  failedIds: string[]
  issues: DependencyIssue[]
}

export async function bootInstalledExtensions(opts?: {
  records?: readonly InstalledExtensionRecord[]
  importer?: ModuleImporter
}): Promise<BootExtensionsResult> {
  if (getModSystemSnapshot().safeMode) {
    logInfo('extensions', 'extension.boot_skipped_safe_mode', 'Skipped extension loading in safe mode.', {
      step: 'boot',
    })
    return { skippedSafeMode: true, loadedIds: [], failedIds: [], issues: [] }
  }

  const importer = opts?.importer ?? defaultImporter
  const enabled = (opts?.records ?? listInstalledExtensions()).filter(r => r.enabled)
  if (enabled.length === 0) {
    return { skippedSafeMode: false, loadedIds: [], failedIds: [], issues: [] }
  }

  const { order, issues } = resolveExtensionDependencies(enabled)
  const failedIds = new Set<string>()

  for (const issue of issues) {
    failedIds.add(issue.extensionId)
    reportModLoadFailure({
      modId: issue.extensionId,
      modName: issue.extensionName,
      modVersion: issue.version,
      kind: 'dependency-error',
      step: 'resolve',
      cause: issue.cause,
      message: issue.message,
      nextStep: issue.nextStep,
      details: {
        issueKind: issue.kind,
        ...(issue.requiredId ? { requiredId: issue.requiredId } : {}),
        ...(issue.requiredRange ? { requiredRange: issue.requiredRange } : {}),
        ...(issue.installedVersion ? { installedVersion: issue.installedVersion } : {}),
        ...(issue.cycle ? { cycle: issue.cycle } : {}),
      },
    })
  }

  const loadedIds: string[] = []

  for (const record of order) {
    if (isModQuarantined(record.id)) {
      failedIds.add(record.id)
      continue
    }

    const failedDep = Object.keys(record.requires ?? {}).find(depId => failedIds.has(depId))
    if (failedDep) {
      failedIds.add(record.id)
      const depName = enabled.find(r => r.id === failedDep)?.name ?? failedDep
      reportModLoadFailure({
        modId: record.id,
        modName: record.name,
        modVersion: record.version,
        kind: 'dependency-error',
        step: 'resolve',
        cause: `dependency_failed:${failedDep}`,
        message: `${record.name} (${record.version}) could not start because ${depName} did not load.`,
        nextStep: `Fix ${depName} first, or turn off ${record.name}.`,
        details: { requiredId: failedDep },
      })
      continue
    }

    const ok = await loadInstalledRecord(record, importer)
    if (ok) {
      loadedIds.push(record.id)
    } else {
      failedIds.add(record.id)
    }
  }

  return {
    skippedSafeMode: false,
    loadedIds,
    failedIds: [...failedIds],
    issues,
  }
}

export function unloadAllExtensions(): void {
  resetExtensionRegistry()
}
