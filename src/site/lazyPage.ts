import { createElement, Fragment, useEffect, useState, type ComponentType } from 'react'
import { ErrorScreen } from './components/ErrorScreen'
import { logError, logWarn } from './core/log'
import { PageSkeleton, type PageShape } from './ui/loading'
import { arrive } from './core/arrival'
import { whenCalm } from './core/whenCalm'

/**
 * A page that lives in its own chunk. Once its chunk has loaded it renders
 * synchronously with no Suspense frame, so preloading it while the browser is
 * idle makes the first visit as instant as any other.
 *
 * When a chunk fails to load (for example offline), the failure is kept and
 * logged once, and the page renders a clear retry screen instead of looping.
 * Reconnecting online or clicking Try again retries once.
 */
/** Set while the site reloads itself for a new version, so it can never reload twice in a row. */
export const RELOAD_FOR_NEW_VERSION_KEY = 'syntax.reload-for-new-version.v1'

/** How the site reloads itself; a test replaces run to watch it. */
export const pageReload = { run: () => window.location.reload() }

/** The browser's words when a page's file is gone, as after a new version replaced it. */
const MISSING_FILE = /dynamically imported module|Importing a module script failed|module script/i

/**
 * When a page's file is gone because a new version of the site replaced it, load the new
 * version once instead of showing an error. Returns true when the reload has started.
 */
export function reloadForNewVersion(name: string, error: Error): boolean {
  if (typeof window === 'undefined' || !MISSING_FILE.test(error.message)) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  try {
    if (sessionStorage.getItem(RELOAD_FOR_NEW_VERSION_KEY)) return false
    sessionStorage.setItem(RELOAD_FOR_NEW_VERSION_KEY, '1')
  } catch {
    return false
  }
  logWarn('app', 'app.page_reload_new_version', `The ${name} page changed in a new version, so Syntax is loading it.`, {
    page: name,
    reason: error.message,
  })
  pageReload.run()
  return true
}

export interface LazyPage<P> {
  (props: P): ReturnType<typeof createElement>
  preload: () => Promise<void>
  retry: () => Promise<void>
}

/**
 * How a page waits for its file: in the shape of the page (PageSkeleton), or, for a page with a
 * wait of its own, a component drawn beside it that is told whether the page is still pending.
 */
export type PageWait<P> = PageShape | ComponentType<P & { pending: boolean }>

export function lazyPage<P extends object>(
  name: string,
  load: () => Promise<ComponentType<P>>,
  wait: PageWait<P> = 'page',
): LazyPage<P> {
  const Loading = typeof wait === 'string' ? null : wait
  let Loaded: ComponentType<P> | null = null
  let failure: Error | null = null
  let pending: Promise<void> | null = null
  const listeners = new Set<() => void>()
  let onlineCleanup: (() => void) | null = null

  const notify = () => {
    for (const listener of listeners) {
      listener()
    }
  }

  const detachOnlineListener = () => {
    if (onlineCleanup) {
      onlineCleanup()
      onlineCleanup = null
    }
  }

  const attachOnlineListener = () => {
    if (onlineCleanup || typeof window === 'undefined') return
    const onOnline = () => {
      detachOnlineListener()
      if (!Loaded && failure) {
        if (listeners.size > 0) {
          void retry()
        } else {
          failure = null
        }
      }
    }
    window.addEventListener('online', onOnline)
    onlineCleanup = () => window.removeEventListener('online', onOnline)
  }

  const preload = () => {
    if (Loaded || failure) return Promise.resolve()
    pending ??= load().then(
      component => {
        Loaded = component
        failure = null
        pending = null
        try {
          sessionStorage.removeItem(RELOAD_FOR_NEW_VERSION_KEY)
        } catch {
          // Storage unavailable: nothing to clear.
        }
        detachOnlineListener()
        // Someone is looking at the outline: the page rises into its place instead of snapping.
        if (listeners.size > 0) arrive()
        notify()
      },
      (error: unknown) => {
        const err =
          error instanceof Error ? error : new Error(`The ${name} page could not be loaded.`)
        pending = null
        if (reloadForNewVersion(name, err)) return
        failure = err
        logError('app', 'app.page_load_failed', `The ${name} page could not be loaded.`, {
          page: name,
          reason: err.message,
          offline: typeof navigator !== 'undefined' ? navigator.onLine === false : false,
        })
        attachOnlineListener()
        notify()
      },
    )
    return pending
  }

  const retry = () => {
    if (Loaded) return Promise.resolve()
    detachOnlineListener()
    failure = null
    pending = null
    notify()
    return preload()
  }

  function LazyPageLoader(props: P) {
    const [, setTick] = useState(0)
    const settledOnRender = Loaded !== null || failure !== null

    useEffect(() => {
      const bump = () => setTick(t => t + 1)
      listeners.add(bump)
      if (!settledOnRender && (Loaded || failure)) bump()
      if (!Loaded && !failure && !pending) {
        void preload()
      }
      return () => {
        listeners.delete(bump)
      }
    }, [settledOnRender])

    const page = Loaded ? createElement(Loaded, props) : failure ? renderError(failure) : null
    if (Loading) {
      return createElement(Fragment, null, page, createElement(Loading, { ...props, pending: page === null }))
    }
    return page ?? createElement(PageSkeleton, { shape: wait as PageShape, label: `Loading ${name}` })
  }

  function renderError(failure: Error) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    return createElement(ErrorScreen, {
      heading: isOffline ? `${name} needs a connection` : `${name} didn't load`,
      copy: isOffline
        ? `You're offline. Reconnect and try again to open ${name}.`
        : `The rest of Syntax still works. Try loading ${name} again.`,
      error: failure,
      primaryLabel: 'Try again',
      onPrimary: () => {
        void retry()
      },
      testId: 'page-error-state',
    })
  }

  function Page(props: P) {
    if (Loaded && !Loading) return createElement(Loaded, props)
    return createElement(LazyPageLoader, props)
  }

  return Object.assign(Page, { preload, retry })
}

/** Loads every page chunk once the browser has a quiet moment. */
export function preloadWhenIdle(
  pages: ReadonlyArray<{ preload: () => Promise<void> }>,
): () => void {
  if (typeof window === 'undefined') return () => {}
  const run = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    for (const page of pages) void page.preload()
  }
  // Evaluating a chunk is one task that cannot be split: wait for a calm
  // moment so it does not interrupt the first scroll.
  return whenCalm(run)
}
