import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { generateServiceWorkerSource } from './src/site/core/offline/swGenerator'

/** The test build keeps direct page imports so a click resolves in the same
 * turn. The site build must not, or those pages stay in the first script. */
function dropTestPageImports(): Plugin {
  return {
    name: 'syntax-drop-test-page-imports',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0]?.replace(/\\/g, '/') ?? ''
      if (!file.endsWith('/src/site/SiteApp.tsx')) return null
      const next = code
        .replace("import { LibraryPage as LibraryPageSync } from './library/LibraryPage'\n", '')
        .replace("import { WelcomePage as WelcomePageSync } from './welcome/WelcomePage'\n", '')
        .replace("import { SignInWindow as SignInWindowSync } from './account/SignInWindow'\n", '')
        .replace('? LibraryPageSync', '? (null as never)')
        .replace('? WelcomePageSync', '? (null as never)')
        .replace('? SignInWindowSync', '? (null as never)')
      return next === code ? null : { code: next, map: null }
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

/** The short commit this build was made from, so the owner can tell builds apart. */
export function readBuildCommit(): string {
  const fromEnv = (process.env.VITE_SYNTAX_COMMIT ?? '').trim()
  if (fromEnv) return fromEnv
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'unknown'
  }
}

/** Asks the browser to fetch the next pages while the first script runs,
 * without waiting until a click. Course stays out: it is large and not the
 * usual next step. */
function preloadNextPages(base: string): Plugin {
  const needles = ['LibraryPage.tsx', 'WelcomePage.tsx', 'ProfilePage.tsx']
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return {
    name: 'syntax-preload-next-pages',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html
        const hrefs: string[] = []
        for (const item of Object.values(bundle)) {
          if (item.type !== 'chunk' || !item.facadeModuleId) continue
          const id = item.facadeModuleId.replace(/\\/g, '/')
          if (needles.some(needle => id.endsWith(needle))) hrefs.push(item.fileName)
        }
        if (hrefs.length === 0) return html
        const links = hrefs
          .map(file => `    <link rel="modulepreload" crossorigin href="${normalizedBase}${file.replace(/^\.\//, '')}" />`)
          .join('\n')
        return html.replace('</head>', `${links}\n  </head>`)
      },
    },
  }
}

function buildCommitMeta(commit: string): Plugin {
  return {
    name: 'syntax-build-commit-meta',
    transformIndexHtml(html) {
      const safe = commit.replace(/[^0-9a-zA-Z._-]/g, '')
      return html.replace('</head>', `    <meta name="syntax-build" content="${safe}" />
  </head>`)
    },
  }
}

export default defineConfig(() => {
  const base = process.env.VITE_BASE ?? '/'
  const commit = readBuildCommit()
  return {
    base,
    define: {
      'import.meta.env.VITE_SYNTAX_COMMIT': JSON.stringify(commit),
    },
    plugins: [
      dropTestPageImports(),
      react(),
      rewritePublicCssUrls(base),
      deferEntryStylesheet(),
      generateOfflineServiceWorker(),
      preloadNextPages(base),
      buildCommitMeta(commit),
    ],
    server: {
      host: '0.0.0.0',
      port: 5189,
      strictPort: true,
      allowedHosts: true,
    },
  }
})
