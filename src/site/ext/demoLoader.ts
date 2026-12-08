import type { SyntaxChannel } from '../channel'
import { logWarn } from '../log'
import { bootInstalledExtensions, unloadAllExtensions } from './loader'
import {
  clearInstalledExtensionsStore,
  installSyntaxPackage,
} from './packageStore'

export type DemoExtensionKey = 'examples' | 'missing' | 'broken'

const DEMO_PACKAGES: Record<DemoExtensionKey, readonly string[]> = {
  examples: [
    'examples/extensions/example.shapes.syntax',
    'examples/extensions/example.gallery.syntax',
  ],
  missing: ['examples/extensions/example.gallery.syntax'],
  broken: ['examples/extensions/example.broken.syntax'],
}

export function isDemoExtensionsAllowed(channel: SyntaxChannel): boolean {
  return channel !== 'stable'
}

export function parseDemoExtensionKeys(search: string, hash = ''): DemoExtensionKey[] {
  const sources = [search]
  const qIdx = hash.indexOf('?')
  if (qIdx >= 0) sources.push(hash.slice(qIdx))

  const keys = new Set<DemoExtensionKey>()
  for (const raw of sources) {
    const clean = raw.startsWith('?') ? raw.slice(1) : raw
    if (!clean) continue
    const param = new URLSearchParams(clean).get('ext')
    if (!param) continue
    for (const part of param.split(',')) {
      const k = part.trim().toLowerCase()
      if (k === 'examples' || k === 'missing' || k === 'broken') {
        keys.add(k)
      }
    }
  }
  return [...keys]
}

export async function loadDevDemoExtensions(
  channel: SyntaxChannel,
  urlOverride?: { search?: string; hash?: string },
): Promise<() => void> {
  if (!isDemoExtensionsAllowed(channel)) return () => {}

  const search =
    urlOverride?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const hash = urlOverride?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')
  const keys = parseDemoExtensionKeys(search, hash)
  if (keys.length === 0) return () => {}

  const packagePaths = new Set<string>()
  for (const key of keys) {
    for (const p of DEMO_PACKAGES[key]) {
      packagePaths.add(p)
    }
  }

  // Start from a clean set for the requested demo scenario so `?ext=missing` is never masked by a previous `?ext=examples` visit.
  unloadAllExtensions()
  clearInstalledExtensionsStore()

  for (const relPath of packagePaths) {
    try {
      const url = new URL(relPath, document.baseURI).href
      const res = await fetch(url, { cache: 'no-cache' })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${relPath}`)
      }
      const buf = await res.arrayBuffer()
      await installSyntaxPackage(buf)
    } catch (err) {
      logWarn('extensions', 'extension.demo_fetch_failed', `Could not load demo package "${relPath}".`, {
        path: relPath,
        cause: err instanceof Error ? err.message : String(err),
      })
    }
  }

  await bootInstalledExtensions()
  return () => unloadAllExtensions()
}
