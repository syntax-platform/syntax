import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { clearLogEntries, getLogEntries } from '../core/log'
import { registerOfflineShell } from '../core/offline/registerSw'
import { generateServiceWorkerSource, LANGUAGE_CACHE } from '../core/offline/swGenerator'
import { parseSyntaxBackup } from '../core/storage/deviceBackup'
import { SiteRootErrorBoundary } from '../SiteRootErrorBoundary'
import { dismissNotice } from '../notice/notify'

afterEach(() => {
  cleanup()
  clearLogEntries()
  dismissNotice()
  vi.restoreAllMocks()
})

describe('offline shell when a request fails', () => {
  it('serves a cached page offline, an offline page only for navigation, and keeps the old shell if install fails', async () => {
    const source = generateServiceWorkerSource({ version: 't08', precacheUrls: ['./assets/app.js'] })
    const origin = 'http://127.0.0.1:4328'
    const shell = new Response('<!doctype html><title>Syntax</title>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    })
    const script = new Response('console.log(1)', { status: 200, headers: { 'Content-Type': 'text/javascript' } })

    const withShell = await runWorker(source, {
      origin,
      files: {
        [`${origin}/`]: shell.clone(),
        [`${origin}/index.html`]: shell.clone(),
        [`${origin}/assets/app.js`]: script.clone(),
      },
    })
    await withShell.install()
    expect(withShell.skipped).toBe(true)

    const cachedPage = await withShell.fetch({
      url: `${origin}/library`,
      mode: 'navigate',
      online: false,
    })
    expect(cachedPage.status).toBe(200)
    expect(await cachedPage.text()).toContain('Syntax')

    const bare = await runWorker(source, { origin, files: {} })
    const offlinePage = await bare.fetch({
      url: `${origin}/library`,
      mode: 'navigate',
      online: false,
    })
    expect(offlinePage.status).toBe(503)
    const html = await offlinePage.text()
    expect(html).toContain("You're offline")
    expect(html).toContain('class="sema"')
    expect(html).toContain('data:image/png;base64,')
    expect(html).toContain('image-rendering: pixelated')
    expect(html).not.toContain('<svg')
    expect(html).toContain('Reload')
    expect(html).toContain('prefers-color-scheme: dark')

    await expect(
      withShell.fetch({ url: `${origin}/assets/other.js`, mode: 'same-origin', online: false }),
    ).rejects.toThrow(/offline/)

    const oldName = 'syntax-shell-old'
    const broken = await runWorker(source, {
      origin,
      files: { [`${origin}/`]: shell.clone() },
      caches: [oldName],
    })
    await expect(broken.install()).rejects.toThrow(/missing/)
    expect(broken.skipped).toBe(false)
    expect(await broken.cacheNames()).toContain(oldName)
  })

  it('keeps a language from release to release, and only its newest file', async () => {
    const origin = 'http://127.0.0.1:4328'
    const file = (name: string) => `${origin}/assets/${name}`
    const worker = await runWorker(generateServiceWorkerSource({ version: 'later', precacheUrls: [] }), {
      origin,
      files: Object.fromEntries(['compiler-aaaaaaaa.wasm', 'compiler-bbbbbbbb.wasm', 'classes-aaaaaaaa.bin'].map(name => [file(name), new Response(name)])),
      caches: ['syntax-shell-old'],
    })
    const get = (name: string, online: boolean) => worker.fetch({ url: file(name), mode: 'cors', online })
    await get('compiler-aaaaaaaa.wasm', true)
    await get('classes-aaaaaaaa.bin', true)
    await worker.activate()
    expect(await worker.cacheNames()).toEqual([LANGUAGE_CACHE])
    expect(await (await get('compiler-aaaaaaaa.wasm', false)).text()).toBe('compiler-aaaaaaaa.wasm')
    await get('compiler-bbbbbbbb.wasm', true)
    expect(await (await get('compiler-bbbbbbbb.wasm', false)).text()).toBe('compiler-bbbbbbbb.wasm')
    await expect(get('compiler-aaaaaaaa.wasm', false)).rejects.toThrow(/offline/)
    expect((await get('classes-aaaaaaaa.bin', false)).ok).toBe(true)
  })

  it('logs when the worker cannot register, and does not show a notice', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: vi.fn().mockRejectedValue(new Error('blocked')) },
    })
    const reg = await registerOfflineShell({ allowInDev: true })
    expect(reg).toBeNull()
    const entry = getLogEntries().find(item => item.event === 'offline.sw_register_failed')
    expect(entry?.level).toBe('warn')
    expect(entry?.data).toMatchObject({ reason: 'blocked' })
    expect(document.querySelector('[data-sonner-toast]')).toBeNull()
  })
})

interface WorkerHarness {
  install: () => Promise<void>
  activate: () => Promise<void>
  fetch: (input: { url: string; mode: string; online: boolean }) => Promise<Response>
  cacheNames: () => Promise<string[]>
  skipped: boolean
}

function runWorker(
  source: string,
  options: { origin: string; files: Record<string, Response>; caches?: string[] },
): Promise<WorkerHarness> {
  const stores = new Map<string, Map<string, Response>>()
  for (const name of options.caches ?? []) stores.set(name, new Map())

  const cacheApi = {
    open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map())
      const store = stores.get(name)!
      return Promise.resolve({
        addAll(urls: string[]) {
          return Promise.all(
            urls.map(async url => {
              const absolute = new URL(url, options.origin).href
              const file = options.files[absolute]
              if (!file) throw new Error(`missing ${absolute}`)
              store.set(absolute, file.clone())
              store.set(url, file.clone())
            }),
          )
        },
        match(request: Request | string) {
          const key = typeof request === 'string' ? request : request.url
          const hit = store.get(key) || store.get(new URL(key, options.origin).href)
          return Promise.resolve(hit ? hit.clone() : undefined)
        },
        put(request: Request | string, response: Response) {
          const key = typeof request === 'string' ? request : request.url
          store.set(key, response.clone())
          return Promise.resolve()
        },
        keys: () => Promise.resolve([...store.keys()].map(url => ({ url }))),
        delete: (request: { url: string }) => Promise.resolve(store.delete(request.url)),
      })
    },
    keys() {
      return Promise.resolve([...stores.keys()])
    },
    match(request: Request | string) {
      const key = typeof request === 'string' ? request : request.url
      for (const store of stores.values()) {
        const hit = store.get(key)
        if (hit) return Promise.resolve(hit.clone())
      }
      return Promise.resolve(undefined)
    },
    delete(name: string) {
      return Promise.resolve(stores.delete(name))
    },
  }

  const listeners = new Map<string, (event: FetchEventLike | InstallEventLike) => void>()
  const state = { skipped: false }
  const self = {
    addEventListener(type: string, fn: (event: FetchEventLike | InstallEventLike) => void) {
      listeners.set(type, fn)
    },
    skipWaiting() {
      state.skipped = true
      return Promise.resolve()
    },
    clients: { claim: () => Promise.resolve() },
    location: { origin: options.origin },
    registration: { scope: `${options.origin}/` },
  }
  const fetchImpl = (request: Request | string) => {
    const url = typeof request === 'string' ? request : request.url
    const file = options.files[url]
    if (!file) return Promise.reject(new Error('offline'))
    return Promise.resolve(file.clone())
  }
  const run = new Function('self', 'caches', 'fetch', source)
  run(self, cacheApi, fetchImpl)

  return Promise.resolve({
    get skipped() {
      return state.skipped
    },
    cacheNames: () => cacheApi.keys(),
    install() {
      let done: Promise<unknown> = Promise.resolve()
      listeners.get('install')?.({
        waitUntil(promise: Promise<unknown>) {
          done = promise
        },
      })
      return done.then(() => undefined)
    },
    activate() {
      let done: Promise<unknown> = Promise.resolve()
      listeners.get('activate')?.({ waitUntil(promise: Promise<unknown>) { done = promise } })
      return done.then(() => undefined)
    },
    async fetch(input) {
      const request = { method: 'GET', url: input.url, mode: input.mode }
      const onlineFetch = input.online ? fetchImpl : () => Promise.reject(new Error('offline'))
      const runOffline = new Function('self', 'caches', 'fetch', source)
      runOffline(self, cacheApi, onlineFetch)
      let answered: Promise<Response> | undefined
      const later: Promise<unknown>[] = []
      listeners.get('fetch')?.({
        request,
        respondWith(promise: Promise<Response>) {
          answered = promise
        },
        waitUntil(promise: Promise<unknown>) {
          later.push(promise)
        },
      })
      if (!answered) throw new Error('no response')
      const response = await answered
      await Promise.all(later)
      return response
    },
  })
}

interface FetchEventLike {
  request: { method: string; url: string; mode: string }
  respondWith: (promise: Promise<Response>) => void
  waitUntil: (promise: Promise<unknown>) => void
}

interface InstallEventLike {
  waitUntil: (promise: Promise<unknown>) => void
}

describe('backup files that are not the current version', () => {
  it('logs an old version instead of failing silently', () => {
    expect(parseSyntaxBackup(JSON.stringify({ version: 0, data: {} }))).toBeNull()
    const entry = getLogEntries().find(item => item.event === 'profile.backup_unreadable')
    expect(entry?.level).toBe('warn')
    expect(entry?.data).toMatchObject({ reason: 'old-version' })
  })
})

describe('the error page next step', () => {
  it('offers Reload as well as Try Again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    function Thrower(): never {
      throw new Error('Root render error')
    }
    render(
      <SiteRootErrorBoundary channel="stable">
        <Thrower />
      </SiteRootErrorBoundary>,
    )
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
  })
})

it('keeps account replies out of offline storage', async () => {
  const origin = 'https://example.test'
  const url = origin + '/api/courses'
  const worker = await runWorker(generateServiceWorkerSource({ version: 'private', precacheUrls: [] }), {
    origin, files: { [url]: new Response('private') },
  })
  await worker.fetch({ url, mode: 'same-origin', online: true }).catch(() => undefined)
  await expect(worker.fetch({ url, mode: 'same-origin', online: false })).rejects.toThrow()
})
