import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { clerkJSScriptUrl } from '@clerk/shared/loadClerkJsScript'
import { generateServiceWorkerSource } from './src/site/core/offline/swGenerator'
import { buildAddresses } from './address'
import { writeChannelSky } from './src/site/channelSky/channelSky'
import { devCourseServer } from './scripts/dev-server.mjs'
import { devSetup } from './scripts/dev-setup.mjs'
import { holdsDevHome } from './scripts/dev-home.mjs'
import { writeDevHome } from './src/site/core/dev/devHomeScript'

// Syntax's own courses come from the official course repository; `npm ci` puts them in courses/. Without
// them the app would open with an empty Library and no error, so the build, Dev and the tests stop here.
if (!existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'courses/sample-modular-clocks.syntax'))) {
  throw new Error("Syntax's courses are not in courses/. Run: npm run courses")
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

/** Syntax's own course files are written to be read. The build carries the same course without the spaces between. */
function compactCourses(): Plugin {
  return {
    name: 'syntax-compact-courses',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const [file, query] = id.split('?')
      if (query !== 'raw' || !file!.endsWith('.syntax')) return
      this.addWatchFile(file!)
      const text = JSON.stringify(JSON.parse(readFileSync(file!, 'utf8')))
      return `export default ${JSON.stringify(text)}`
    },
  }
}

/**
 * While a style file of the start is still on its way, a page that is fetched does not know it by `rel` and adds it once more,
 * after the others, where its rules win over theirs. So the second one goes as soon as both are in.
 */
const STANDS_IN_ORDER = [
  "if(this.rel!=='stylesheet'){this.rel='stylesheet';return}",
  'this.onload=null;',
  "for(const twin of document.querySelectorAll('link[rel=stylesheet]')){",
  'if(twin===this||twin.href!==this.href)continue;',
  "if(twin.sheet)twin.remove();else twin.addEventListener('load',twin.remove)}",
].join('')

function deferEntryStylesheet(): Plugin {
  return {
    name: 'syntax-defer-entry-stylesheet',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        /<link rel="stylesheet"([^>]*href="[^"]+"[^>]*)>/g,
        (_match, attrs: string) =>
          `<link rel="preload" as="style"${attrs} onload="${STANDS_IN_ORDER}"><noscript><link rel="stylesheet"${attrs}></noscript>`,
      )
    },
  }
}

/**
 * A signed-in person's courses show once their account has answered (DECISIONS N149), and that is a row of questions:
 * Clerk's script, who is here, then the course server. The page asks for the script and opens both lines at once,
 * instead of after its own code has run.
 */
function askForAccountEarly(): Plugin {
  let publishableKey = ''
  let server = ''
  return {
    name: 'syntax-ask-for-account-early',
    apply: 'build',
    configResolved({ env }) {
      publishableKey = (env.VITE_CLERK_PUBLISHABLE_KEY ?? '').trim()
      server = (env.VITE_SYNTAX_SERVER_URL ?? '').trim()
    },
    transformIndexHtml(_html, { path: page }) {
      if (!publishableKey.startsWith('pk_') || page !== '/index.html') return
      const script = clerkJSScriptUrl({ publishableKey })
      const link = (attrs: Record<string, string | boolean>) => ({ tag: 'link', attrs, injectTo: 'head' as const })
      return [
        link({ rel: 'preload', as: 'script', href: script, crossorigin: 'anonymous' }),
        // Its questions carry cookies, and those go on a line of their own.
        link({ rel: 'preconnect', href: new URL(script).origin }),
        ...(server ? [link({ rel: 'preconnect', href: new URL(server).origin, crossorigin: 'anonymous' })] : []),
      ]
    },
  }
}

/** The styles of a full lesson's paper are large and few people open one, so nobody gets them ahead of time. */
const ONLY_ON_PAPER = /(^|\/)(Paper|Reference)-[^/]*\.css$/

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
        } else if (item.type === 'asset' && item.fileName.endsWith('.css') && !ONLY_ON_PAPER.test(item.fileName)) {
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

/** The licenses of the packages in the build ask for a copy of themselves beside it. */
function shipNotices(): Plugin {
  return {
    name: 'syntax-third-party-notices',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'third-party-notices.txt', source: readFileSync(path.resolve(root, 'THIRD-PARTY-NOTICES.md'), 'utf8') })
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

/** The package or release version label (for example "0.1.0"). */
export function readBuildVersion(): string {
  const tag = (process.env.VITE_RELEASE_TAG ?? process.env.VITE_SYNTAX_VERSION ?? '').trim().replace(/^v/i, '')
  if (tag) return tag
  try {
    const pkg = JSON.parse(readFileSync(path.resolve(root, 'package.json'), 'utf8')) as { version?: string }
    return (pkg.version ?? '0.1.0').trim()
  } catch {
    return '0.1.0'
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

/** The sky in the top bar that marks Dev and Beta, in both pages. */
function channelSky(): Plugin {
  let setting = ''
  return {
    name: 'syntax-channel-sky',
    configResolved(config) {
      setting = config.env.VITE_SYNTAX_CHANNEL ?? ''
    },
    transformIndexHtml: html => writeChannelSky(html, setting),
  }
}

/** Dev's own account and data, first in the head of both pages (DECISIONS N1xxA). `npm run dev` is Dev whatever it is dressed as. */
function devHome(serving: boolean): Plugin {
  let setting = ''
  return {
    name: 'syntax-dev-home',
    configResolved(config) {
      setting = serving ? 'local' : (config.env.VITE_SYNTAX_CHANNEL ?? '')
    },
    transformIndexHtml: { order: 'post', handler: html => writeDevHome(html, setting) },
  }
}

const root = path.dirname(fileURLToPath(import.meta.url))
const courseSrc = path.resolve(root, 'packages/course/src').replace(/\\/g, '/')

/** This worktree's course package. The shared install still points at another checkout. */
export function coursePackageAlias(): { find: RegExp; replacement: string }[] {
  return [
    { find: /^@syntax-platform\/course\/(python\.wasm.*)$/, replacement: `${courseSrc}/../python/$1` },
    { find: /^@syntax-platform\/course\/((?:java|python-full)\/.*)$/, replacement: `${courseSrc}/../$1` },
    { find: /^@syntax-platform\/course\/(.*)$/, replacement: `${courseSrc}/$1` },
    { find: /^@syntax-platform\/course$/, replacement: `${courseSrc}/index.ts` },
  ]
}

export default defineConfig(({ command }) => {
  // A build puts the app under the website, at the address address.ts gives it; the dev server stays at the root.
  const { website, app, websiteBase, appBase } = buildAddresses(process.env)
  const base = command === 'build' ? appBase : (process.env.VITE_BASE ?? '/')
  // Beside the app on one host the website is a path, so any host that serves the build works.
  const websiteFromApp = command === 'build' && appBase !== '/' ? websiteBase : website
  const commit = readBuildCommit()
  const version = readBuildVersion()
  const stableAppUrl = /^https?:\/\//i.test(app) ? app : 'https://app.syntax1.one/'
  const betaAppUrl = stableAppUrl.includes('://app.')
    ? stableAppUrl.replace('://app.', '://beta.')
    : 'https://beta.syntax1.one/'
  const serving = command === 'serve'
  const withDevHome = serving || holdsDevHome(process.env)
  return {
    base,
    resolve: { alias: coursePackageAlias() },
    define: {
      'import.meta.env.VITE_SYNTAX_COMMIT': JSON.stringify(commit),
      'import.meta.env.VITE_SYNTAX_VERSION': JSON.stringify(version),
      'import.meta.env.VITE_SYNTAX_APP_ORIGIN': JSON.stringify(stableAppUrl.replace(/\/+$/, '')),
      'import.meta.env.VITE_SYNTAX_BETA_ORIGIN': JSON.stringify(betaAppUrl.replace(/\/+$/, '')),
      'import.meta.env.VITE_SYNTAX_DEV_HOME': JSON.stringify(withDevHome ? '1' : ''),
      'import.meta.env.VITE_SYNTAX_WEBSITE_URL': JSON.stringify(websiteFromApp),
    },
    plugins: [
      react(),
      compactCourses(),
      rewritePublicCssUrls(base),
      deferEntryStylesheet(),
      askForAccountEarly(),
      generateOfflineServiceWorker(),
      shipNotices(),
      buildCommitMeta(commit),
      channelSky(),
      ...(withDevHome ? [devHome(serving)] : []),
      // `npm run dev` only: what this checkout chose to show, and the course server beside the app. Never in a build.
      ...(serving ? [devSetup({ root }), devCourseServer({ root })] : []),
    ],
    // Two pages from one build: Syntax and the Component Showcase.
    // The website (website/) builds into dist/ first; the app goes in dist/app/ beside it.
    build: {
      outDir: 'dist/app',
      rollupOptions: {
        input: {
          main: path.resolve(root, 'index.html'),
          showcase: path.resolve(root, 'showcase.html'),
        },
      },
    },
    server: {
      host: '0.0.0.0',
      strictPort: true,
      allowedHosts: true,
    },
  }
})
