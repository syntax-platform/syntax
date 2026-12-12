import { createElement, Fragment, useEffect, useState, type ComponentType } from 'react'
import { ErrorScreen } from './components/ErrorScreen'
import { logError } from './core/log'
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
export interface LazyPage<P> {
  (props: P): ReturnType<typeof createElement>
  preload: () => Promise<void>
  retry: () => Promise<void>
}

export function lazyPage<P extends object>(
  name: string,
  load: () => Promise<ComponentType<P>>,
  Loading?: ComponentType<P & { pending: boolean }>,
): LazyPage<P> {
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
        detachOnlineListener()
        notify()
      },
      (error: unknown) => {
        const err =
          error instanceof Error ? error : new Error(`The ${name} page could not be loaded.`)
        failure = err
        pending = null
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
    return page ?? createElement('div', { className: 'sx-page-loading', 'aria-busy': 'true' })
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

/** Loads page chunks one at a time, each after a quiet moment.
 * Evaluating a chunk is one task that cannot be split. Doing every page in
 * the same turn froze the screen just after it opened. */
export function preloadWhenIdle(
  pages: ReadonlyArray<{ preload: () => Promise<void> }>,
): () => void {
  if (typeof window === 'undefined') return () => {}
  let cancel = () => {}
  let stopped = false
  const step = (index: number) => {
    if (stopped || index >= pages.length) return
    const page = pages[index]
    if (!page) return
    cancel = whenCalm(() => {
      if (stopped) return
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      void page.preload().then(
        () => step(index + 1),
        () => step(index + 1),
      )
    })
  }
  step(0)
  return () => {
    stopped = true
    cancel()
  }
}
