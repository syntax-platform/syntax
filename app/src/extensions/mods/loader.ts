import { HOST_MODULES, MOD_ASSET_RESOLVER, type ModManifest, type SyntaxMod } from '@syntax/sdk'
import moduleShimUrl from 'es-module-shims?url'
import { modScope, type ModInstall } from './repository'
import { packagePath } from './package'

export interface ModLoader {
  mode: 'service-worker' | 'blob' | 'dev'
  load: () => Promise<SyntaxMod>
  assetUrl: (path: string) => string
  dispose: () => void
}

const hostModules: ReadonlySet<string> = new Set(HOST_MODULES)
const assetResolvers = new Map<string, ModLoader['assetUrl']>()
const assetResolver = Symbol.for(MOD_ASSET_RESOLVER)
const hostGlobals = globalThis as typeof globalThis & {
  [assetResolver]?: (importer: string, path: string) => string | undefined
}
hostGlobals[assetResolver] = (importer, path) => assetResolvers.get(importer)?.(path)

const scriptUrl = new URL('mod-sw.js', modScope)
let serviceWorkerRegistration: Promise<ServiceWorkerRegistration> | undefined
function isControlled() {
  return navigator.serviceWorker.controller?.scriptURL === scriptUrl.href
}

export async function prepareModWorker(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  if (isControlled()) return true
  try {
    serviceWorkerRegistration ??= navigator.serviceWorker.register(scriptUrl, {
      scope: modScope.pathname,
      updateViaCache: 'none',
    }).catch(error => {
      serviceWorkerRegistration = undefined
      throw error
    })
    await serviceWorkerRegistration
    if (isControlled()) return true
    return await new Promise<boolean>(resolve => {
      const onChange = () => {
        if (isControlled()) finish(true)
      }
      const finish = (active: boolean) => {
        clearTimeout(timer)
        navigator.serviceWorker.removeEventListener('controllerchange', onChange)
        resolve(active)
      }
      const timer = setTimeout(() => finish(false), 1500)
      navigator.serviceWorker.addEventListener('controllerchange', onChange)
      onChange()
    })
  } catch {
    return false
  }
}

async function importMod(url: string, load = (path: string) => import(/* @vite-ignore */ path)): Promise<SyntaxMod> {
  const namespace = await load(url)
  if (typeof namespace.default?.activate !== 'function') {
    throw new Error('The entry must export a mod with defineMod().')
  }
  return namespace.default
}

export async function loadModStyles(urls: readonly string[], signal?: AbortSignal) {
  const links: HTMLLinkElement[] = []
  const remove = () => links.forEach(link => link.remove())
  try {
    await Promise.all(urls.map(url => new Promise<void>((resolve, reject) => {
      const link = document.createElement('link')
      links.push(link)
      link.rel = 'stylesheet'
      link.href = url
      link.onload = () => resolve()
      link.onerror = () => reject(new Error(`Could not load stylesheet ${url}`))
      document.head.append(link)
    })))
    signal?.throwIfAborted()
    return remove
  } catch (error) {
    remove()
    throw error
  }
}

export function urlModLoader(base: URL, manifest: ModManifest, mode: 'service-worker' | 'dev'): ModLoader {
  const assetUrl = (path: string) => new URL(packagePath(path), base).href
  return { mode, assetUrl, load: () => importMod(assetUrl(manifest.entry)), dispose: () => undefined }
}

const relativeCssUrl = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/g
const blobModules = new Map<string, string>()
let moduleShim: Promise<typeof window.importShim> | undefined
let supportsLateImportMaps: boolean | undefined

function loadModuleShim() {
  moduleShim ??= (async () => {
    const hostMap = document.querySelector('script[data-syntax-host-modules]')?.textContent
    if (!hostMap) throw new Error('The Syntax host module map is missing.')
    const imports = (JSON.parse(hostMap) as { imports: Record<string, string> }).imports
    window.esmsInitOptions = {
      shimMode: true,
      noLoadEventRetriggers: true,
      revokeBlobURLs: true,
      // Use the same React and SDK module instances as the application.
      skip: Object.values(imports),
      resolve: (specifier, parent, resolve) => blobModules.get(specifier) ?? resolve(specifier, parent),
    }
    await import(/* @vite-ignore */ moduleShimUrl)
    window.importShim.addImportMap({ imports })
    return window.importShim
  })().catch(error => {
    moduleShim = undefined
    throw error
  })
  return moduleShim
}

async function blobModLoader({ files, manifest }: ModInstall): Promise<ModLoader> {
  const { init, parse } = await import('es-module-lexer/js')
  await init()
  const urls = new Map<string, string>()
  const imports: Record<string, string> = {}
  const base = new URL(`__mod_blob/${crypto.randomUUID()}/`, modScope)
  const resolveRelative = (importer: string, dependency: string) => {
    const target = new URL(dependency, new URL(importer, base))
    if (!target.href.startsWith(base.href)) throw new Error(`"${dependency}" leaves the mod package.`)
    return packagePath(target.pathname.slice(base.pathname.length))
  }
  const assetUrl = (path: string) => {
    const url = urls.get(packagePath(path))
    if (!url) throw new Error(`Mod asset "${path}" was not found.`)
    return url
  }
  const dispose = () => {
    for (const [path, url] of urls) {
      blobModules.delete(new URL(path, base).href)
      assetResolvers.delete(url)
      URL.revokeObjectURL(url)
    }
    urls.clear()
  }
  try {
    for (const [path, file] of files) {
      if (!path.endsWith('.js') && !path.endsWith('.css')) urls.set(path, URL.createObjectURL(file))
    }
    for (const [path, file] of files) {
      if (path.endsWith('.css')) {
        const css = (await file.text()).replace(relativeCssUrl, (match, quoted, single, bare) => {
          const value = (quoted ?? single ?? bare) as string
          if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value)) return match
          return `url("${assetUrl(resolveRelative(path, value))}")`
        })
        urls.set(path, URL.createObjectURL(new Blob([css], { type: 'text/css' })))
      }
      if (!path.endsWith('.js')) continue
      let source = await file.text()
      const [specifiers] = parse(source, path)
      for (const item of [...specifiers].reverse()) {
        if (item.type === 'import-meta') continue
        const name = item.specifier
        if (!name) throw new Error(`Unsupported dynamic import in ${path}. Use a literal or import.meta.glob.`)
        if (hostModules.has(name)) continue
        if (!name.startsWith('.') || !files.has(resolveRelative(path, name))) {
          throw new Error(`Missing bundled module "${name}" in ${path}.`)
        }
        const absolute = new URL(resolveRelative(path, name), base).href
        const specifier = item.type === 'dynamic' ? JSON.stringify(absolute) : absolute
        source = source.slice(0, item.start) + specifier + source.slice(item.end)
      }
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      urls.set(path, url)
      assetResolvers.set(url, assetUrl)
      imports[new URL(path, base).href] = url
    }
    const entry = assetUrl(manifest.entry)
    if (supportsLateImportMaps !== false && typeof import.meta.resolve === 'function') {
      const map = document.createElement('script')
      map.type = 'importmap'
      map.textContent = JSON.stringify({ imports })
      document.head.append(map)
      map.remove()
      // Firefox may ignore a second import map added after the app starts. Check without fetching.
      supportsLateImportMaps = import.meta.resolve(new URL(manifest.entry, base).href) === entry
      if (supportsLateImportMaps) return { mode: 'blob', assetUrl, load: () => importMod(entry), dispose }
    }
    for (const [specifier, url] of Object.entries(imports)) blobModules.set(specifier, url)
    const shim = await loadModuleShim()
    return { mode: 'blob', assetUrl, load: () => importMod(entry, shim), dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

export async function createModLoader(record: ModInstall): Promise<ModLoader> {
  if (await prepareModWorker()) {
    return urlModLoader(new URL(`__mods/${record.revision}/`, modScope), record.manifest, 'service-worker')
  }
  return blobModLoader(record)
}
