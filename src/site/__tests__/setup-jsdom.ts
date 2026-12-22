import { afterEach } from 'vitest'
import { toast } from 'sonner'

// The jsdom files run in Vitest's vmForks pool, which keeps files apart only by giving each one a fresh context. With a
// single worker (--maxWorkers=1, --no-file-parallelism) Vitest runs every file in one shared context instead, so one
// file's modules, storage and page would leak into the next. Stop rather than run with that leak.
const marked = globalThis as { syntaxTestFileContext?: true }
if (marked.syntaxTestFileContext) {
  throw new Error('Two test files share one context. Run the jsdom tests with at least two workers.')
}
marked.syntaxTestFileContext = true

// Node 22 and later ship their own global localStorage and sessionStorage. Without a storage
// file they are undefined, and they hide the versions jsdom provides, so tests fail on newer
// Node while passing on older Node. Vitest keeps the jsdom instance on `globalThis.jsdom`;
// point both globals at its storage.
interface JsdomHolder {
  jsdom?: { window: { localStorage: Storage; sessionStorage: Storage } }
}

const dom = (globalThis as unknown as JsdomHolder).jsdom
if (dom) {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    const storage = dom.window[name]
    Object.defineProperty(globalThis, name, { configurable: true, get: () => storage })
  }
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}

if (typeof globalThis.CSS === 'undefined') {
  globalThis.CSS = { escape: (text: string) => text.replace(/[^\w-]/g, '\\$&') } as unknown as typeof CSS
}

// jsdom lays nothing out: its elements measure as nothing, and its ranges cannot be asked at all.
if (typeof Range !== 'undefined' && !Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () => new DOMRect()
}

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

// Sonner keeps its notices in one store for the whole file; close them after
// each test so one test's notice never shows in the next.
afterEach(() => {
  toast.dismiss()
})