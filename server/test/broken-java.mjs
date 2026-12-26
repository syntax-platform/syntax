// Stands in for the thread that works courses out, with a Java compiler that breaks as a real one did.
import { syncBuiltinESMExports } from 'node:module'
import threads, { workerData } from 'node:worker_threads'

const work = import.meta.resolve('@syntax-platform/course/work/apart')
if (!('large' in workerData)) {
  const { works } = await import(new URL('./thread.js', work).href)
  works('making', () => { throw new RangeError('array element access out of bounds') })
} else {
  const { Worker } = threads
  threads.Worker = class extends Worker {
    constructor(file, options) { super(String(file).endsWith('java-thread.js') ? new URL(import.meta.url) : file, options) }
  }
  syncBuiltinESMExports()
  await import(new URL('./apart-thread.js', work).href)
}
