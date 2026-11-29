import { unzipSync } from 'fflate'
import { MOD_MANIFEST, parseModManifest, type ModManifest } from '@syntax/sdk'

const mime: Record<string, string> = {
  js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  mp4: 'video/mp4', webm: 'video/webm', vtt: 'text/vtt', mp3: 'audio/mpeg',
  ogg: 'audio/ogg', wav: 'audio/wav', woff: 'font/woff', woff2: 'font/woff2',
  wasm: 'application/wasm',
}

export function packagePath(path: string): string {
  if (!path || path.length > 240 || path.split('/').some(part => !/^[\w.-]+$/.test(part) || part === '.' || part === '..')) {
    throw new Error(`Invalid package path: "${path}".`)
  }
  return path
}

export function contentType(path: string) {
  return mime[path.slice(path.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream'
}

export interface ModPackage {
  manifest: ModManifest
  files: Map<string, Blob>
  source: string
}

export async function readModPackage(data: Blob, source: string): Promise<ModPackage> {
  const archive = unzipSync(new Uint8Array(await data.arrayBuffer()))
  const file = Object.hasOwn(archive, MOD_MANIFEST) ? archive[MOD_MANIFEST] : undefined
  if (!file) throw new Error(`The .syntax archive has no ${MOD_MANIFEST} at its root.`)
  const manifest = parseModManifest(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file)))
  const files = new Map<string, Blob>()
  for (const [name, bytes] of Object.entries(archive)) {
    if (name.endsWith('/') && bytes.length === 0) continue
    files.set(packagePath(name), new Blob([new Uint8Array(bytes)], { type: contentType(name) }))
  }
  for (const path of [
    manifest.entry, ...(manifest.styles ?? []),
    ...(manifest.icon ? [manifest.icon] : []),
    ...(manifest.previewImages ?? []).filter(path => !/^https?:\/\//.test(path)),
  ]) {
    if (!files.has(packagePath(path))) throw new Error(`Missing package file "${path}".`)
  }
  return { manifest, files, source }
}

export async function downloadModPackage(input: string): Promise<ModPackage> {
  const url = new URL(input)
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) {
    throw new Error('Enter an HTTPS URL for a .syntax file.')
  }
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(45_000) })
  if (!response.ok) throw new Error(`Could not download the mod (HTTP ${response.status}).`)
  return readModPackage(await response.blob(), response.url)
}
