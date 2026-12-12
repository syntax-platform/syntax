import { execSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { generateServiceWorkerSource } from './src/site/core/offline/swGenerator'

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

/** Pages built beside the app (plan/blueprints/landing.md): Landing, Courses, Make a Course, Open Source and the changelog. */
const LANDING_PAGES = ['landing', 'courses', 'make', 'open-source', 'changelog']

const COURSE_LIST_ID = 'virtual:syntax-course-list'

/**
 * The Courses page lists Syntax's own course files (courses/*.syntax). It needs a few words from each,
 * not the whole files, so this reads them at build time and hands the page a short summary.
 */
export function courseListPlugin(): Plugin {
  const dir = fileURLToPath(new URL('./courses/', import.meta.url))
  return {
    name: 'syntax-course-list',
    resolveId(id) {
      return id === COURSE_LIST_ID ? `\0${COURSE_LIST_ID}` : null
    },
    load(id) {
      if (id !== `\0${COURSE_LIST_ID}`) return null
      const list = []
      for (const file of readdirSync(dir).filter(name => name.endsWith('.syntax')).sort()) {
        this.addWatchFile(path.join(dir, file))
        try {
          const doc = JSON.parse(readFileSync(path.join(dir, file), 'utf8'))
          const lessons = Array.isArray(doc.lessons) ? doc.lessons : []
          list.push({
            id: String(doc.id),
            name: String(doc.name),
            description: String(doc.description ?? ''),
            subject: String(doc.subject ?? ''),
            facts: Array.isArray(doc.facts) ? doc.facts.map(String).slice(0, 3) : [],
            lessons: lessons.map((lesson: { name?: unknown; pages?: unknown[] }) => ({
              name: String(lesson.name ?? ''),
              pages: Array.isArray(lesson.pages) ? lesson.pages.length : 0,
            })),
          })
        } catch {
          // A file that is not JSON is left off the page; the app's checker reports it.
        }
      }
      return `export default ${JSON.stringify(list)}`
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
        // The landing pages are their own pages; the app's offline copy skips them.
        if (item.type === 'chunk' && item.isEntry && LANDING_PAGES.includes(item.name)) continue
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

const courseSrc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'packages/course/src').replace(/\\/g, '/')

/** This worktree's course package. The shared install still points at another checkout. */
export function coursePackageAlias(): { find: RegExp; replacement: string }[] {
  return [
    { find: /^@syntax-platform\/course\/(.*)$/, replacement: `${courseSrc}/$1` },
    { find: /^@syntax-platform\/course$/, replacement: `${courseSrc}/index.ts` },
  ]
}

export default defineConfig(() => {
  const base = process.env.VITE_BASE ?? '/'
  const commit = readBuildCommit()
  return {
    base,
    resolve: { alias: coursePackageAlias() },
    define: {
      'import.meta.env.VITE_SYNTAX_COMMIT': JSON.stringify(commit),
    },
    plugins: [
      react(),
      courseListPlugin(),
      rewritePublicCssUrls(base),
      deferEntryStylesheet(),
      generateOfflineServiceWorker(),
      buildCommitMeta(commit),
    ],
    build: {
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          landing: fileURLToPath(new URL('./landing/index.html', import.meta.url)),
          courses: fileURLToPath(new URL('./courses/index.html', import.meta.url)),
          make: fileURLToPath(new URL('./make/index.html', import.meta.url)),
          'open-source': fileURLToPath(new URL('./open-source/index.html', import.meta.url)),
          changelog: fileURLToPath(new URL('./changelog/index.html', import.meta.url)),
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5189,
      strictPort: true,
      allowedHosts: true,
    },
  }
})
