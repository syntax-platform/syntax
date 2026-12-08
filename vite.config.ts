import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const SHARED_IMPORT_MAP: Record<string, string> = {
  react: 'src/site/ext/shared/react.ts',
  'react/jsx-runtime': 'src/site/ext/shared/react-jsx-runtime.ts',
  'react-dom': 'src/site/ext/shared/react-dom.ts',
  '@syntax/kit/v1': 'src/site/ext/shared/kit-v1.ts',
}

function sharedImportMap(): Plugin {
  const root = import.meta.dirname
  return {
    name: 'syntax-shared-import-map',
    config() {
      const input: Record<string, string> = {
        index: path.join(root, 'index.html'),
      }
      for (const [spec, file] of Object.entries(SHARED_IMPORT_MAP)) {
        const key = 'shared-' + spec.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
        input[key] = path.join(root, file)
      }
      return {
        build: {
          rollupOptions: {
            input,
            preserveEntrySignatures: 'strict',
          },
        },
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const imports: Record<string, string> = {}
        for (const [spec, file] of Object.entries(SHARED_IMPORT_MAP)) {
          if (ctx.bundle) {
            const abs = path.join(root, file).replace(/\\/g, '/')
            const chunk = Object.values(ctx.bundle).find(
              c => c.type === 'chunk' && c.isEntry && c.facadeModuleId?.replace(/\\/g, '/') === abs,
            )
            if (!chunk || chunk.type !== 'chunk') {
              throw new Error(`syntax-shared-import-map: no entry chunk for "${spec}"`)
            }
            imports[spec] = './' + chunk.fileName
          } else {
            imports[spec] = '/' + file
          }
        }
        return [
          {
            tag: 'script',
            attrs: { type: 'importmap' },
            children: JSON.stringify({ imports }, null, 2),
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  }
}

function rewritePublicCssUrls(base: string): Plugin {
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return {
    name: 'syntax-rewrite-public-css-urls',
    apply: 'build',
    generateBundle(_options, bundle) {
      if (normalizedBase === '/') return
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'asset' && chunk.fileName.endsWith('.css') && typeof chunk.source === 'string') {
          chunk.source = chunk.source.replace(
            /url\(\s*(['"]?)\/assets\//g,
            `url($1${normalizedBase}assets/`,
          )
        }
      }
    },
  }
}

export default defineConfig(() => {
  const base = process.env.VITE_BASE ?? '/'
  return {
    base,
    plugins: [react(), sharedImportMap(), rewritePublicCssUrls(base)],
    server: {
      host: '0.0.0.0',
      port: 5189,
      strictPort: true,
      allowedHosts: true,
    },
  }
})
