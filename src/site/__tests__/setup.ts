import { afterEach, beforeAll } from 'vitest'
import { toast } from 'sonner'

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

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

// Pages split into their own chunks render synchronously once loaded; load them
// all before the tests so navigation in a test behaves as on a warm site.
beforeAll(async () => {
  const { SPLIT_PAGES } = await import('../SiteApp')
  await Promise.all(SPLIT_PAGES.map(page => page.preload()))
})

// Sonner keeps its notices in one store for the whole file; close them after
// each test so one test's notice never shows in the next.
afterEach(() => {
  toast.dismiss()
})
