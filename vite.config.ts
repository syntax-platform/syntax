import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { generateServiceWorkerSource } from './src/site/offline/swGenerator'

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

function deferEntryStylesheet(): Plugin {
  return {
    name: 'syntax-defer-entry-stylesheet',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        /<link rel="stylesheet"([^>]*href="[^"]+"[^>]*)>/g,
        (_match, attrs: string) =>
          `<link rel="preload" as="style"${attrs} onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet"${attrs}></noscript>`,
      )
    },
  }
}

/**
 * Starts the Latin Plus Jakarta Sans file downloading with the page itself.
 * Without this the browser only asks for it once Home is first laid out, so
 * Home appears in the fallback font, swaps a second later, and every line of
 * text is laid out twice (a long task in the middle of the first scroll).
 */
function preloadPrimaryFont(base: string): Plugin {
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return {
    name: 'syntax-preload-primary-font',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html
        const font = Object.values(bundle).find(
          item => item.type === 'asset' && /plus-jakarta-sans-latin-wght-normal[^/]*\.woff2$/.test(item.fileName),
        )
        if (!font) return html
        const link = `<link rel="preload" as="font" type="font/woff2" href="${normalizedBase}${font.fileName}" crossorigin>`
        return html.replace('</title>', `</title>\n    ${link}`)
      },
    },
  }
}

function generateOfflineServiceWorker(): Plugin {
  return {
    name: 'syntax-offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const precacheUrls: string[] = ['./', './index.html', './favicon.svg']
      const hash = createHash('sha256')

      for (const item of Object.values(bundle)) {
        hash.update(item.fileName)
        if (item.type === 'chunk' && item.isEntry) {
          precacheUrls.push(`./${item.fileName}`)
          const importedCss = (item as { viteMetadata?: { importedCss?: Set<string> } })
            .viteMetadata?.importedCss
          if (importedCss) {
            for (const cssFile of importedCss) {
              precacheUrls.push(`./${cssFile}`)
            }
          }
        } else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
          precacheUrls.push(`./${item.fileName}`)
        }
      }

      const version = hash.digest('hex').slice(0, 12)
      const source = generateServiceWorkerSource({ version, precacheUrls })
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source,
      })
    },
  }
}

export default defineConfig(() => {
  const base = process.env.VITE_BASE ?? '/'
  return {
    base,
    plugins: [
      react(),
      rewritePublicCssUrls(base),
      deferEntryStylesheet(),
      preloadPrimaryFont(base),
      generateOfflineServiceWorker(),
    ],
    server: {
      host: '0.0.0.0',
      port: 5189,
      strictPort: true,
      allowedHosts: true,
    },
  }
})
