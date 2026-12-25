// Runs a learner's program on this page, sealed off from it. The program runs in a worker inside a frame that has
// no address of its own, so it cannot reach the account, saved work or the network, and one that never ends can
// be cut off without the page noticing. The same harness ran the author's solution, so a test means the same here.
import { HARNESS } from '@syntax-platform/course/parts/code/harness'
import { PYTHON_HARNESS } from '@syntax-platform/course/parts/code/python-harness'
import pythonFile from '@syntax-platform/course/python.wasm?url'
import { runPage } from '@syntax-platform/course/parts/code/web'
import { compile } from '@syntax-platform/course/parts/code/compile'
import { asRun, readRun, TIME_LIMIT, wholeCode, type CodeRun, type CodeTask, type RawRun, type RawTest, type Stopped } from '@syntax-platform/course/parts/code/run'

const LIMIT_MS = 2000
/** How long the frame itself may take to start, on a slow phone. */
const START_MS = 8000
const CANNOT_RUN: Stopped = { name: 'NoRunner', message: 'This browser did not let the code run. Reload the page and try again.', line: null }

export interface RunProgress { line?: string; test?: RawTest }

/* The worker answers to its frame only. What a lesson's program is not given, it cannot find: the same list is
   missing where the author's solution is run. */
const WORKER = `
const answer = self.postMessage.bind(self)
const run = ${HARNESS}
const runPython = ${PYTHON_HARNESS}
self.onmessage = event => {
  self.onmessage = null
  for (const name of ['postMessage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts', 'indexedDB', 'caches',
    'BroadcastChannel', 'Worker', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'close', 'navigator', 'location']) {
    for (let at = self; at; at = Object.getPrototypeOf(at)) { try { delete at[name] } catch {} }
  }
  const { module, ...job } = event.data
  const begin = module ? WebAssembly.compile(module) : Promise.resolve(null)
  begin.then(python => {
    answer({ began: true })
    return python ? runPython(python, job, step => answer(step), () => false) : run(job, step => answer(step))
  }).then(done => answer({ done }), error => answer({ done: null }))
}
`
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:">
<script>
const url = URL.createObjectURL(new Blob([${JSON.stringify(WORKER).replaceAll('<', '\\u003c')}], { type: 'text/javascript' }))
let worker = null
onmessage = event => {
  const port = event.ports[0]
  if (worker) worker.terminate()
  worker = null
  if (!port) return
  try {
    worker = new Worker(url)
    worker.onmessage = heard => port.postMessage(heard.data)
    worker.onerror = () => port.postMessage({ failed: true })
    worker.postMessage(event.data)
  } catch { port.postMessage({ failed: true }) }
}
<\/script>`

let frame: Promise<HTMLIFrameElement> | null = null

function openFrame(): Promise<HTMLIFrameElement> {
  frame ??= new Promise(resolve => {
    const el = document.createElement('iframe')
    el.setAttribute('sandbox', 'allow-scripts')
    el.setAttribute('aria-hidden', 'true')
    el.title = 'Runs the code'
    el.tabIndex = -1
    el.style.display = 'none'
    el.srcdoc = FRAME
    el.onload = () => resolve(el)
    document.body.append(el)
  })
  return frame
}

let python: Promise<ArrayBuffer> | null = null
/** Python itself, fetched when a page first needs it. One that did not arrive is asked for again. */
const pythonBytes = () => (python ??= fetch(pythonFile).then(got => {
  if (!got.ok) throw new Error(`Python did not arrive (${got.status})`)
  return got.arrayBuffer()
}).catch(error => { python = null; throw error }))

/** Gets the frame ready before it is needed, so the first run is as quick as the rest. */
export const warmUp = (language?: CodeTask['language']) => {
  if (language === 'html') return
  void openFrame()
  if (language === 'python') pythonBytes().catch(() => undefined)
}

const stoppedAt = (stopped: Stopped, printed: string[] = [], tests: RawTest[] = []): RawRun => ({ printed, more: false, stopped, tests })

async function runSource(source: string, { tests, seed }: Pick<CodeTask, 'tests' | 'seed'>, module: ArrayBuffer | null, onProgress: (step: RunProgress) => void, limit: number): Promise<RawRun> {
  const el = await openFrame()
  const { port1, port2 } = new MessageChannel()
  const printed: string[] = []
  const done: RawTest[] = []
  return new Promise(resolve => {
    const finish = (run: RawRun) => {
      window.clearTimeout(clock)
      port1.close()
      // Ends the worker, finished or not.
      el.contentWindow?.postMessage(null, '*')
      resolve(run)
    }
    let clock = window.setTimeout(() => finish(stoppedAt(CANNOT_RUN)), START_MS)
    port1.onmessage = ({ data }: MessageEvent<{ began?: true; failed?: true; done?: unknown } & RunProgress>) => {
      if (data.began) {
        window.clearTimeout(clock)
        clock = window.setTimeout(() => finish(stoppedAt(TIME_LIMIT, printed, done)), limit)
      } else if (data.failed) finish(stoppedAt(CANNOT_RUN))
      else if ('done' in data) finish(asRun(data.done))
      else {
        if (typeof data.line === 'string') printed.push(data.line)
        if (data.test) done.push(data.test)
        onProgress(data)
      }
    }
    el.contentWindow!.postMessage({ source, tests, seed, module }, '*', [port2])
  })
}

export async function runCode(task: CodeTask, code: string, onProgress: (step: RunProgress) => void = () => undefined, limit = LIMIT_MS): Promise<CodeRun> {
  const source = wholeCode(task, code)
  if (task.language === 'html') return readRun(task, code, runPage(source, task.tests))
  if (task.language === 'python') return readRun(task, code, await runSource(source, task, await pythonBytes(), onProgress, limit))
  const compiled = compile(task.language, source)
  const raw = compiled.ok ? await runSource(compiled.js, task, null, onProgress, limit) : stoppedAt(compiled.stopped)
  return readRun(task, code, raw)
}
