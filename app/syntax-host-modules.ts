import { createRequire } from 'node:module'
import { HOST_MODULES } from '@syntax/sdk'
import type { Plugin } from 'vite'

const require = createRequire(import.meta.url)
const hostPrefix = '__host/'
const hostVirtualPrefix = '\0syntax-host:'

const hostFiles = new Map(HOST_MODULES.map((specifier, index) => [
  `${hostPrefix}${index}.js`, specifier,
]))

// V1 host modules (DECISIONS B12): stable file names, so a name never changes meaning when the
// list changes. The V1 loader rewrites extension imports to these URLs; there is no import map.
export const V1_HOST_MODULES = {
  react: 'react',
  'react/jsx-runtime': 'react-jsx-runtime',
  'react-dom': 'react-dom',
  'react-dom/client': 'react-dom-client',
  '@syntax/api': 'syntax-api',
  '@syntax/lesson': 'syntax-lesson',
  zod: 'zod',
} as const
const v1VirtualPrefix = '\0syntax-host-v1:'
const v1TableId = 'virtual:syntax/host-modules'
const v1Files = new Map(Object.entries(V1_HOST_MODULES).map(([specifier, name]) => [`${hostPrefix}v1/${name}.js`, specifier]))

function shimSource(specifier: string) {
  if (specifier === 'react' || specifier.startsWith('react/') || specifier.startsWith('react-dom')) {
    const names = Object.keys(require(specifier)).filter(name => name !== 'default' && /^[\w$]+$/.test(name))
    return `import module from ${JSON.stringify(specifier)}; export default module; export const { ${names.join(', ')} } = module;`
  }
  const styles = specifier === '@syntax/ui/math' ? '@syntax/ui/math/styles.css'
    : specifier === '@syntax/draw' ? '@syntax/draw/styles.css'
      : undefined
  return `${styles ? `
    import url from ${JSON.stringify(styles + '?url')};
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    await new Promise((resolve, reject) => {
      link.onload = resolve;
      link.onerror = () => reject(new Error('Cannot load SDK styles: ' + url));
      document.head.append(link);
    });
  ` : ''} export * from ${JSON.stringify(specifier)};`
}

export function syntaxHostModules(base: string): Plugin {
  const prefix = (base === './' ? '/' : base).replace(/\/?$/, '/')
  let production = false
  return {
    name: 'syntax-v3-host-modules',
    config: () => ({ optimizeDeps: { include: [...HOST_MODULES] } }),
    configResolved(config) {
      production = config.command === 'build'
    },
    resolveId(id) {
      if (id === v1TableId) return '\0' + v1TableId
      if (id.startsWith(hostVirtualPrefix) || id.startsWith(v1VirtualPrefix)) return id
      const path = id.startsWith(prefix) ? id.slice(prefix.length) : id
      const v1 = v1Files.get(path)
      if (v1) return v1VirtualPrefix + v1
      const specifier = hostFiles.get(path)
      return specifier && hostVirtualPrefix + specifier
    },
    load(id) {
      if (id === '\0' + v1TableId) {
        const table = Object.fromEntries([...v1Files].map(([file, specifier]) => [specifier, prefix + file]))
        return `export const hostModules = ${JSON.stringify(table)};`
      }
      if (id.startsWith(v1VirtualPrefix)) return shimSource(id.slice(v1VirtualPrefix.length))
      return id.startsWith(hostVirtualPrefix) ? shimSource(id.slice(hostVirtualPrefix.length)) : undefined
    },
    buildStart() {
      if (!production) return
      for (const [fileName, specifier] of hostFiles) {
        this.emitFile({ type: 'chunk', id: hostVirtualPrefix + specifier, fileName, preserveSignature: 'strict' })
      }
      for (const [fileName, specifier] of v1Files) {
        this.emitFile({ type: 'chunk', id: v1VirtualPrefix + specifier, fileName, preserveSignature: 'strict' })
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler() {
        const imports = Object.fromEntries([...hostFiles].map(([file, specifier]) => [specifier, prefix + file]))
        return [{ tag: 'script', attrs: { type: 'importmap', 'data-syntax-host-modules': true }, children: JSON.stringify({ imports }), injectTo: 'head-prepend' }]
      },
    },
  }
}
