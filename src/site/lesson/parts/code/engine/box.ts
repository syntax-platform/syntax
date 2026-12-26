// Runs a learner's program on this page, sealed off from it. The program runs in a worker inside a frame that has no
// address of its own, so it cannot reach the account, saved work or the network, and one that never ends can be cut off
// without the page noticing. Every run has a worker to itself, made ready before it is asked for, so nothing is left
// from the run before and a press is answered at once.

/** Something that can be started in a worker and handed jobs. */
export interface Kit {
  name: string
  /** JavaScript of an expression: `parts => (job, step, late) => result`, or a promise of either. */
  boot: string
  /** What it is started with. A WebAssembly file arrives there compiled. */
  parts(onProgress?: OnProgress): Promise<Record<string, ArrayBuffer>>
  /** It takes long to start and holds nothing of a program, so the same one does job after job. */
  keeps?: true
}
/** How much has arrived, from 0 to 1. */
export type OnProgress = (part: number) => void

export interface Watch<S> {
  limit: number
  onStep?(step: S): void
  signal?: AbortSignal
}
/** `late`: the limit was over. `halted`: the learner stopped it. `failed`: this browser did not let it run. */
export type Ended<T> = { done: T } | { cut: 'late' | 'halted' | 'failed' }

/** How long a worker may take to start, on a slow phone. */
const START_MS = 30_000
/** A program that asks the time stops itself. One that is deep inside a single step is cut off this much later. */
const GRACE_MS = 700

/* What a lesson's program is not given, it cannot find: the same list is missing where the author's solution is run. */
const WORKER = `
const answer = self.postMessage.bind(self)
let run = null, stays = false
const hear = event => {
  const { boot, keeps, parts, job, limit } = event.data
  if (boot) {
    stays = keeps
    for (const name of ['postMessage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts', 'indexedDB', 'caches',
      'BroadcastChannel', 'Worker', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'close', 'navigator', 'location']) {
      for (let at = self; at; at = Object.getPrototypeOf(at)) { try { delete at[name] } catch {} }
    }
    Promise.resolve(parts).then((0, eval)(boot)).then(made => { run = made; answer({ ready: true }) }, error => answer({ failed: String(error && error.stack || error) }))
    return
  }
  if (!stays) removeEventListener('message', hear)
  const until = Date.now() + limit
  Promise.resolve().then(() => run(job, step => answer({ step }), () => Date.now() > until)).then(done => answer({ done }), error => answer({ failed: String(error && error.stack || error) }))
}
addEventListener('message', hear)
`
/* The frame keeps what every worker starts with, and one worker of each kit that is ready and waiting. */
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:">
<script>
const url = URL.createObjectURL(new Blob([${JSON.stringify(WORKER).replaceAll('<', '\\u003c')}], { type: 'text/javascript' }))
const kits = {}
const start = kit => {
  const worker = new Worker(url)
  const ready = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.ready ? resolve(worker) : reject(new Error(data.failed))
    worker.onerror = event => reject(new Error(event.message))
  })
  worker.postMessage({ boot: kit.boot, keeps: kit.keeps, parts: kit.parts })
  ready.catch(() => {})
  return kit.next = { worker, ready }
}
const compiled = async parts => Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([name, bytes]) => [name, name.endsWith('.wasm') ? await WebAssembly.compile(bytes) : bytes])))
onmessage = async ({ data, ports: [port] }) => {
  if (data.kit) {
    try {
      const kit = kits[data.kit] = { boot: data.boot, keeps: data.keeps, parts: await compiled(data.parts) }
      await start(kit).ready
      port.postMessage({ ready: true })
    } catch (error) { port.postMessage({ failed: String(error && error.stack || error) }) }
    return
  }
  const kit = kits[data.use], mine = kit.next || start(kit)
  let over = false
  const leave = clean => {
    if (over) return
    over = true
    if (!(kit.keeps && clean)) { mine.worker.terminate(); if (kit.next === mine) kit.next = null }
    if (!kit.next) start(kit)
  }
  if (!kit.keeps) kit.next = null
  // Pressed again before the last word of a run: the worker that is waiting is cut off as well.
  port.onmessage = () => leave(false)
  try { await mine.ready } catch (error) { leave(false); port.postMessage({ failed: String(error) }); return }
  if (over) return
  mine.worker.onmessage = heard => {
    port.postMessage(heard.data)
    if ('done' in heard.data || heard.data.failed) leave('done' in heard.data)
  }
  mine.worker.onerror = event => { port.postMessage({ failed: event.message }); leave(false) }
  port.postMessage({ began: true })
  mine.worker.postMessage({ job: data.job, limit: data.limit }, data.job.moves || [])
}
<\/script>`

let frame: Promise<HTMLIFrameElement> | null = null
const openFrame = () => (frame ??= new Promise<HTMLIFrameElement>(resolve => {
  const el = document.createElement('iframe')
  el.setAttribute('sandbox', 'allow-scripts')
  el.setAttribute('aria-hidden', 'true')
  el.title = 'Runs the code'
  el.tabIndex = -1
  el.style.display = 'none'
  el.srcdoc = FRAME
  el.onload = () => resolve(el)
  document.body.append(el)
}))

const started = new Map<string, Promise<void>>()
/** Fetches and starts a kit once. One that did not arrive is asked for again. */
export function start(kit: Kit, onProgress?: OnProgress): Promise<void> {
  const before = started.get(kit.name)
  if (before) return before
  const starting = (async () => {
    const [el, parts] = await Promise.all([openFrame(), kit.parts(onProgress)])
    const { port1, port2 } = new MessageChannel()
    await new Promise<void>((resolve, reject) => {
      port1.onmessage = ({ data }: MessageEvent<{ failed?: string }>) => (data.failed ? reject(new Error(data.failed)) : resolve())
      el.contentWindow!.postMessage({ kit: kit.name, boot: kit.boot, keeps: kit.keeps, parts }, '*', [port2, ...Object.values(parts)])
    }).finally(() => port1.close())
  })()
  started.set(kit.name, starting)
  starting.catch(() => started.delete(kit.name))
  return starting
}

/** Runs one job in a kit that was started. */
export async function run<T, S = never>(kit: Kit, job: object, { limit, onStep, signal }: Watch<S>): Promise<Ended<T>> {
  await start(kit)
  const el = await openFrame()
  const { port1, port2 } = new MessageChannel()
  return new Promise(resolve => {
    let clock = 0
    const finish = (ended: Ended<T>) => {
      window.clearTimeout(clock)
      signal?.removeEventListener('abort', halt)
      if ('cut' in ended) port1.postMessage('stop')
      port1.close()
      resolve(ended)
    }
    const halt = () => finish({ cut: 'halted' })
    clock = window.setTimeout(() => finish({ cut: 'failed' }), START_MS)
    port1.onmessage = ({ data }: MessageEvent<{ began?: true; step?: S; done?: T; failed?: string }>) => {
      if (data.began) {
        window.clearTimeout(clock)
        clock = window.setTimeout(() => finish({ cut: 'late' }), limit + GRACE_MS)
      } else if (data.failed !== undefined) finish({ cut: 'failed' })
      else if ('done' in data) finish({ done: data.done as T })
      else onStep?.(data.step!)
    }
    if (signal?.aborted) return halt()
    signal?.addEventListener('abort', halt)
    el.contentWindow!.postMessage({ use: kit.name, job, limit }, '*', [port2])
  })
}

/** A file, told as it arrives. `size` is its own, not what travels, which is smaller. */
export async function fetchPart(url: string, size: number, onProgress?: OnProgress): Promise<ArrayBuffer> {
  const got = await fetch(url)
  if (!got.ok) throw new Error(`${url} did not arrive (${got.status})`)
  if (!onProgress || !got.body) return got.arrayBuffer()
  const reader = got.body.getReader()
  const pieces: Uint8Array<ArrayBuffer>[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    pieces.push(value)
    length += value.length
    onProgress(Math.min(1, length / size))
  }
  return new Blob(pieces).arrayBuffer()
}
