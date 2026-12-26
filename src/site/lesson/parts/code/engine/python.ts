import { PYTHON_HARNESS } from '@syntax-platform/course/parts/code/python-harness'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import file from '@syntax-platform/course/python.wasm?url'
import { fetchPart, run, start, type Kit } from './box'
import type { Language, RunProgress } from './language'
import { asRaw, gather } from './raw'

export const PYTHON_SIZE = 185618
const kit: Kit = {
  name: 'python',
  boot: `(parts => (job, step, late) => (${PYTHON_HARNESS})(parts['python.wasm'], job, step, late))`,
  parts: async onProgress => ({ 'python.wasm': await fetchPart(file, PYTHON_SIZE, onProgress) }),
}

export const python: Language = {
  load: onProgress => start(kit, onProgress),
  async run(job, watch) {
    const heard = gather(watch)
    return asRaw(await run<RawRun, RunProgress>(kit, job, heard.watch), heard)
  },
}
