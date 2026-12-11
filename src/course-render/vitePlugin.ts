import { build } from 'esbuild'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizePath, type Plugin } from 'vite'
import { COURSE_RENDER_SRC } from '../../shared/coursePages.ts'

/**
 * The course renderer (src/course-render/main.tsx) built into one classic script that every course
 * frame loads from `/course-render.js` (shared/coursePages.ts). A classic script, not a module: the
 * frame is a sandboxed iframe with an opaque origin, which a module script would need CORS for.
 *
 * Like the frame runtime (src/frame-runtime/vitePlugin.ts), esbuild bundles it, React included.
 * The dev server answers `/course-render.js` itself and rebuilds after a change to the renderer;
 * `vite build` writes it beside index.html, where the server's static files serve it.
 */
const ENTRY = fileURLToPath(new URL('./main.tsx', import.meta.url))
const FILE = COURSE_RENDER_SRC.slice(1)

export async function buildCourseRender({ minify = false } = {}): Promise<{ code: string; inputs: string[] }> {
  const result = await build({
    entryPoints: [ENTRY],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    write: false,
    metafile: true,
    legalComments: 'none',
    minify,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': JSON.stringify(minify ? 'production' : 'development') },
  })
  const code = result.outputFiles[0]?.text ?? ''
  const inputs = Object.keys(result.metafile.inputs).map((input) => normalizePath(resolve(input)))
  return { code, inputs }
}

export function courseRender(): Plugin {
  let built: Promise<{ code: string; inputs: string[] }> | null = null
  let inputs = new Set<string>()
  let minify = false
  const current = () => {
    built ??= buildCourseRender({ minify })
      .then((out) => {
        inputs = new Set(out.inputs)
        return out
      })
      .catch((error: unknown) => {
        built = null
        throw error
      })
    return built
  }
  return {
    name: 'syntax:course-render',
    configResolved(config) {
      minify = config.isProduction
    },
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (inputs.has(normalizePath(file))) built = null
      })
      server.middlewares.use(COURSE_RENDER_SRC, (_req, res) => {
        current().then(
          ({ code }) => {
            res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
            res.setHeader('Cache-Control', 'no-cache')
            res.end(code)
          },
          (error: unknown) => {
            console.error('[course-render] the renderer did not build', error)
            res.statusCode = 500
            res.end(
              `console.error(${JSON.stringify('The Syntax course renderer did not build. See the dev server log.')})`,
            )
          },
        )
      })
    },
    async generateBundle() {
      const { code } = await current()
      this.emitFile({ type: 'asset', fileName: FILE, source: code })
    },
  }
}
