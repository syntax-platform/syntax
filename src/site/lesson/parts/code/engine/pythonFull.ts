// Python with everything in it, for a lesson that brings in a large library. It takes seconds to start, so one is kept
// and does run after run; what a program leaves behind is put back before the next (python-full/program.ts).
import { PYTHON_FULL_ENGINE } from '@syntax-platform/course/languages/python-full/engine'
import { pythonFiles } from '@syntax-platform/course/languages/python-full/files'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import { files } from '@syntax-platform/course/python-full/files.json'
import lock from '@syntax-platform/course/python-full/pyodide-lock.json'
import { fetchPart, run, start, type Kit, type OnProgress } from './box'
import type { Language, RunProgress } from './language'
import { asRaw, gather } from './raw'

const FOUND = import.meta.glob<string>('../../../../../../packages/course/python-full/*.{whl,zip,mjs,wasm}', { query: '?url', import: 'default', eager: true })
const URLS = new Map(Object.entries(FOUND).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]))
const LOCK = 'pyodide-lock.json'

async function fetchAll(names: readonly string[], onProgress?: OnProgress): Promise<Record<string, ArrayBuffer>> {
  const sizes = names.map(name => files[name as keyof typeof files].size)
  const whole = sizes.reduce((sum, size) => sum + size, 0)
  const come = names.map(() => 0)
  const got = await Promise.all(names.map((name, n) => fetchPart(URLS.get(name)!, sizes[n]!, part => {
    come[n] = part * sizes[n]!
    onProgress?.(come.reduce((sum, one) => sum + one, 0) / whole)
  })))
  return { [LOCK]: new TextEncoder().encode(JSON.stringify(lock)).buffer, ...Object.fromEntries(names.map((name, n) => [name, got[n]!])) }
}

export function pythonFull(libraries: readonly string[]): Language {
  const names = pythonFiles(lock, libraries).filter(name => name !== LOCK)
  const kit: Kit = {
    name: ['python-full', ...libraries].join('+'),
    boot: PYTHON_FULL_ENGINE,
    parts: onProgress => fetchAll(names, onProgress),
    keeps: true,
  }
  return {
    load: onProgress => start(kit, onProgress),
    // The browser keeps them. One after another, so the page that is open now is never kept waiting for its own.
    async fetchAhead() { for (const name of names) await (await fetch(URLS.get(name)!)).arrayBuffer() },
    async run(job, watch) {
      const heard = gather(watch)
      return asRaw(await run<RawRun, RunProgress>(kit, job, heard.watch), heard)
    },
  }
}
