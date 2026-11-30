// The one loader (spec 01 section 4.3, DECISIONS 7). Files become blob URLs; import specifiers
// are rewritten with es-module-lexer: relative imports to sibling blob URLs (created leaves
// first), host modules to the host's stable shim URLs, and dynamic import() to a host resolver
// so code splitting works. No service worker, no import maps. Every URL is recorded as owned by
// the extension, so a stack trace names it.
import { init, parse } from 'es-module-lexer'
import { messages, type ExtensionId, type MessageCode } from '@syntax/api'

export class LoadError extends Error {
  readonly code: MessageCode
  readonly values: Record<string, string>
  constructor(message: string, code: MessageCode, values: Record<string, string> = {}) {
    super(message)
    this.name = 'LoadError'
    this.code = code
    this.values = values
  }
}

/** Which extension owns a module or asset URL. Read by attribution and the dynamic import resolver. */
const owners = new Map<string, { owner: ExtensionId; graph: GraphState; path: string }>()

interface GraphState {
  owner: ExtensionId
  urls: Map<string, string>
  host: Record<string, string>
  assetUrl(path: string): string
  onEvaluate?: () => void
}

export function ownerOfUrl(url: string): ExtensionId | undefined {
  return owners.get(url)?.owner
}

/** Finds the extension that owns the top-most extension frame in a stack trace. */
export function ownerOfStack(stack: string | undefined): ExtensionId | undefined {
  if (!stack) return undefined
  for (const match of stack.matchAll(/blob:[^\s)'"]+?(?=:\d+:\d+|[\s)'"]|$)/g)) {
    const owner = ownerOfUrl(match[0])
    if (owner) return owner
  }
  return undefined
}

const IMPORT_RESOLVER = Symbol.for('syntax.extension.import')
const EVALUATE = Symbol.for('syntax.extension.evaluate')

function resolveRelative(importer: string, specifier: string): string | undefined {
  const base = new URL(importer, 'pkg:/root/')
  const target = new URL(specifier, base)
  if (target.protocol !== 'pkg:' || !target.pathname.startsWith('/root/')) return undefined
  return decodeURIComponent(target.pathname.slice('/root/'.length))
}

function installResolver() {
  const holder = globalThis as unknown as Record<symbol, unknown>
  if (holder[IMPORT_RESOLVER]) return
  holder[EVALUATE] = (url: string) => owners.get(url)?.graph.onEvaluate?.()
  holder[IMPORT_RESOLVER] = async (
    importerUrl: string,
    load: (url: string, options?: ImportCallOptions) => Promise<unknown>,
    specifier: unknown,
    options?: ImportCallOptions,
  ) => {
    const from = owners.get(importerUrl)
    if (typeof specifier !== 'string') return Promise.reject(new TypeError('import() needs a string.'))
    if (/^(?:https?|data|blob):/.test(specifier)) return load(specifier, options)
    if (from && (specifier.startsWith('./') || specifier.startsWith('../'))) {
      const path = resolveRelative(from.path, specifier)
      const url = path && (path.endsWith('.json') ? from.graph.assetUrl(path) : from.graph.urls.get(path))
      if (url) return load(url, options)
    }
    const host = from?.graph.host[specifier]
    if (host) return load(host, options)
    return Promise.reject(new LoadError(`Syntax does not provide "${specifier}".`, 'EXT_UNKNOWN_IMPORT', { specifier }))
  }
}

export interface ModuleGraph {
  readonly owner: ExtensionId
  readonly entryUrl: string
  readonly stylesheet: string | undefined
  asset(path: string): Promise<string>
  import(): Promise<Record<string, unknown>>
  dispose(): void
}

const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)'"]+))\s*\)/g

export async function prepareModuleGraph(input: {
  owner: ExtensionId
  files: Map<string, Blob>
  /** Host module specifier to absolute URL. */
  host: Record<string, string>
  entry?: string
  onEvaluate?: () => void
}): Promise<ModuleGraph> {
  await init
  installResolver()
  const entry = input.entry ?? 'main.js'
  const state: GraphState = { owner: input.owner, urls: new Map(), host: input.host, assetUrl, onEvaluate: input.onEvaluate }
  let disposed = false
  const created: string[] = []
  const own = (url: string, path: string) => {
    created.push(url)
    owners.set(url, { owner: input.owner, graph: state, path })
    return url
  }
  const dispose = () => {
    disposed = true
    for (const url of created) {
      owners.delete(url)
      URL.revokeObjectURL(url)
    }
    created.length = 0
    state.urls.clear()
  }

  function assetUrl(path: string): string {
    if (disposed) throw new LoadError(messages.EXT_CONTEXT_STOPPED.hint, 'EXT_CONTEXT_STOPPED')
    const existing = state.urls.get(path)
    if (existing) return existing
    const blob = input.files.get(path)
    if (!blob) throw new LoadError(`The package has no file "${path}".`, 'PKG_PATH_INVALID', { path })
    const url = own(URL.createObjectURL(blob), path)
    state.urls.set(path, url)
    return url
  }

  try {
    // Lex every code file and record its relative edges.
    const code = [...input.files.keys()].filter(path => path.endsWith('.js') || path.endsWith('.mjs'))
    const sources = new Map<string, string>()
    const edges = new Map<string, Set<string>>()
    for (const path of code) {
      const source = await input.files.get(path)!.text()
      sources.set(path, source)
      const deps = new Set<string>()
      const [imports] = parse(source, path)
      for (const item of imports) {
        if (item.type !== 'static' && item.type !== 'reexport-star') continue
        const name = item.specifier
        if (name.startsWith('./') || name.startsWith('../')) {
          const target = resolveRelative(path, name)
          const codeTarget = target && /\.m?js$/.test(target)
          const jsonTarget = target?.endsWith('.json') && item.attributes?.some(([key, value]) => key === 'type' && value === 'json')
          if (!target || !input.files.has(target) || !(codeTarget || jsonTarget)) {
            throw new LoadError(`${path} imports ${name}, which is not in the package.`, 'EXT_UNKNOWN_IMPORT', { specifier: name, file: path })
          }
          if (codeTarget) deps.add(target)
          else assetUrl(target)
        } else if (!input.host[name] && !/^(?:https?|data):/.test(name)) {
          throw new LoadError(`Syntax does not provide "${name}".`, 'EXT_UNKNOWN_IMPORT', { specifier: name, file: path })
        }
      }
      edges.set(path, deps)
    }
    if (!sources.has(entry)) throw new LoadError(`The package has no ${entry}.`, 'PKG_MAIN_MISSING')

    // Leaves first, so every importer is written after its dependencies have URLs.
    const order: string[] = []
    const state3 = new Map<string, 'visiting' | 'done'>()
    const visit = (path: string, trail: string[]) => {
      if (state3.get(path) === 'done') return
      if (state3.get(path) === 'visiting') {
        const loop = [...trail.slice(trail.indexOf(path)), path].join(' -> ')
        throw new LoadError(`Code files import each other in a loop: ${loop}.`, 'EXT_CHUNK_CYCLE', { files: loop })
      }
      state3.set(path, 'visiting')
      for (const dep of edges.get(path) ?? []) visit(dep, [...trail, path])
      state3.set(path, 'done')
      order.push(path)
    }
    for (const path of code) visit(path, [])

    for (const path of order) {
      let source = sources.get(path)!
      const [imports] = parse(source, path)
      // Rewrite from the end so earlier offsets stay valid.
      for (const item of [...imports].reverse()) {
        if (item.type === 'import-meta') continue
        if (item.type === 'dynamic') {
          // Keep the native import in the blob so Vite cannot rewrite its options.
          const resolve = 'globalThis[Symbol.for("syntax.extension.import")](import.meta.url, (url, options) => import(url, options), '
          source = source.slice(0, item.importStart) + resolve + source.slice(item.dynamicStart + 1)
          continue
        }
        const name = item.specifier
        let url: string
        if (name.startsWith('./') || name.startsWith('../')) url = state.urls.get(resolveRelative(path, name)!)!
        else url = input.host[name] ?? name
        source = source.slice(0, item.start) + url + source.slice(item.end)
      }
      source = source.replace(/\n\/\/# sourceMappingURL=[^\n]*\s*$/, '\n')
      if (source.startsWith('#!')) source = '//' + source.slice(2)
      const blame = 'globalThis[Symbol.for("syntax.extension.evaluate")](import.meta.url);'
      state.urls.set(path, own(URL.createObjectURL(new Blob([blame, source], { type: 'text/javascript' })), path))
    }

    let stylesheet: string | undefined
    const css = input.files.get('styles.css')
    if (css) {
      stylesheet = (await css.text()).replace(CSS_URL, (match, quoted, single, bare) => {
        const value = (quoted ?? single ?? bare) as string
        if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value)) return match
        const path = resolveRelative('styles.css', value.startsWith('.') ? value : `./${value}`)
        const fragment = value.includes('#') ? value.slice(value.indexOf('#')) : ''
        return path && input.files.has(path) ? `url("${assetUrl(path)}${fragment}")` : match
      })
    }

    const entryUrl = state.urls.get(entry)!
    return {
      owner: input.owner,
      entryUrl,
      stylesheet,
      asset: async path => assetUrl(path.replace(/^\.?\//, '')),
      import: () => import(/* @vite-ignore */ entryUrl),
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
