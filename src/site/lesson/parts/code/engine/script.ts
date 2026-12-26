import { HARNESS } from '@syntax-platform/course/parts/code/harness'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import { run, start, type Kit } from './box'
import type { Language, RunProgress } from './language'
import { asRaw, gather } from './raw'

const kit: Kit = { name: 'script', boot: `(() => ${HARNESS})`, parts: async () => ({}) }

/** JavaScript, and TypeScript once its types are taken out (parts/code/compile.ts). */
export const script: Language = {
  load: () => start(kit),
  async run(job, watch) {
    const heard = gather(watch)
    return asRaw(await run<RawRun, RunProgress>(kit, job, heard.watch), heard)
  },
}
