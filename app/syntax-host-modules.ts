import { createRequire } from 'node:module'
import { HOST_MODULES } from '@syntax/sdk'
import type { Plugin } from 'vite'

const require = createRequire(import.meta.url)
const hostPrefix = '__host/'
const hostVirtualPrefix = '\0syntax-host:'

const hostFiles = new Map(HOST_MODULES.map((specifier, index) => [
  `${hostPrefix}${index}.js`, specifier,
]))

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
      if (id.startsWith(hostVirtualPrefix)) return id
      const path = id.startsWith(prefix) ? id.slice(prefix.length) : id
      const specifier = hostFiles.get(path)
      return specifier && hostVirtualPrefix + specifier
    },
    load(id) {
      return id.startsWith(hostVirtualPrefix) ? shimSource(id.slice(hostVirtualPrefix.length)) : undefined
    },
    buildStart() {
      if (!production) return
      for (const [fileName, specifier] of hostFiles) {
        this.emitFile({ type: 'chunk', id: hostVirtualPrefix + specifier, fileName, preserveSignature: 'strict' })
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
