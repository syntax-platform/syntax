// Turns a dropped .syntax file into a validated package: its manifest, its files and its revision
// id (the SHA-256 of the file, spec 05 section 3.7). Every refusal is a catalogued diagnostic.
import { API_VERSION, diagnostic, parseManifest, supportsSyntaxVersion, type Diagnostic, type SyntaxManifest } from '@syntax/api'
import { readZipEntries, readZipEntry, ZipError, type ZipEntry } from './zip.ts'

export interface SyntaxPackage {
  manifest: SyntaxManifest
  /** Package path to file contents, with a MIME type set from the extension. */
  files: Map<string, Blob>
  /** SHA-256 of the .syntax file in lowercase hex. Reinstalling the same file is a no-op. */
  revision: string
  bytes: number
  diagnostics: Diagnostic[]
}

export type PackageResult = { ok: true; pkg: SyntaxPackage } | { ok: false; diagnostics: Diagnostic[] }

const MIME: Record<string, string> = {
  js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', map: 'application/json',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav',
  woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', wasm: 'application/wasm', txt: 'text/plain', md: 'text/markdown', html: 'text/html',
  vtt: 'text/vtt',
}

export function mimeType(path: string): string {
  return MIME[path.slice(path.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream'
}

/** Portable package paths: segments of letters, digits, ".", "_" and "-", no "..", no leading "/". */
export function isPackagePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\') || path.length > 1024) return false
  return path.split('/').every(segment => /^[A-Za-z0-9._-]+$/.test(segment) && segment !== '.' && segment !== '..')
}

async function sha256(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function readPackage(file: Blob, apiVersion = API_VERSION): Promise<PackageResult> {
  let entries: ZipEntry[]
  try {
    entries = await readZipEntries(file)
  } catch (error) {
    if (error instanceof ZipError && error.reason !== 'not-zip') {
      return { ok: false, diagnostics: [diagnostic('PKG_NOT_ZIP', { problem: error.message })] }
    }
    return { ok: false, diagnostics: [diagnostic('PKG_NOT_ZIP')] }
  }

  const byPath = new Map(entries.map(entry => [entry.path, entry]))
  const badPath = entries.find(entry => !isPackagePath(entry.path))
  if (badPath) return { ok: false, diagnostics: [diagnostic('PKG_PATH_INVALID', { path: badPath.path })] }
  const lower = new Map<string, string>()
  for (const entry of entries) {
    const key = entry.path.toLowerCase()
    if (lower.has(key)) return { ok: false, diagnostics: [diagnostic('PKG_PATH_INVALID', { path: `${lower.get(key)} and ${entry.path} differ only by case` })] }
    lower.set(key, entry.path)
  }

  const manifestEntry = byPath.get('syntax.json')
  if (!manifestEntry) {
    return { ok: false, diagnostics: [diagnostic(byPath.has('manifest.json') ? 'PKG_LEGACY_FORMAT' : 'PKG_MANIFEST_MISSING')] }
  }
  let parsed: ReturnType<typeof parseManifest>
  try {
    parsed = parseManifest(await (await readZipEntry(file, manifestEntry)).text())
  } catch (error) {
    return { ok: false, diagnostics: [diagnostic('PKG_NOT_ZIP', { problem: (error as Error).message })] }
  }
  if (!parsed.ok) return { ok: false, diagnostics: parsed.diagnostics }
  const manifest = parsed.manifest
  if (!byPath.has('main.js')) return { ok: false, diagnostics: [diagnostic('PKG_MAIN_MISSING')] }
  if (!supportsSyntaxVersion(manifest, apiVersion)) {
    return { ok: false, diagnostics: [diagnostic('MANIFEST_SYNTAX_INCOMPATIBLE', { name: manifest.name, range: manifest.syntax, version: apiVersion })] }
  }

  const files = new Map<string, Blob>()
  try {
    for (const entry of entries) files.set(entry.path, await readZipEntry(file, entry, mimeType(entry.path)))
  } catch (error) {
    return { ok: false, diagnostics: [diagnostic('PKG_NOT_ZIP', { problem: (error as Error).message })] }
  }
  return { ok: true, pkg: { manifest, files, revision: await sha256(file), bytes: file.size, diagnostics: parsed.diagnostics } }
}
