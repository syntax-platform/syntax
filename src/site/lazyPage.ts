import { createElement, type ComponentType } from 'react'
import { logError } from './log'

/**
 * A page that lives in its own chunk. Unlike React.lazy, once its chunk has
 * loaded it renders on the spot with no Suspense frame, so preloading it
 * while the browser is idle makes the first visit as instant as any other.
 * A failed load is kept and thrown to the nearest error boundary, with a log
 * entry, instead of retrying forever.
 */
export interface LazyPage<P> {
  (props: P): ReturnType<typeof createElement>
  preload: () => Promise<void>
}

export function lazyPage<P extends object>(name: string, load: () => Promise<ComponentType<P>>): LazyPage<P> {
  let Loaded: ComponentType<P> | null = null
  let failure: unknown = null
  let pending: Promise<void> | null = null

  const preload = () => {
    if (Loaded) return Promise.resolve()
    pending ??= load().then(
      component => {
        Loaded = component
      },
      (error: unknown) => {
        failure = error
        pending = null
        logError('app', 'app.page_load_failed', `The ${name} page could not be loaded.`, {
          page: name,
          reason: error instanceof Error ? error.message : String(error),
        })
      },
    )
    return pending
  }

  function Page(props: P) {
    if (Loaded) return createElement(Loaded, props)
    if (failure) {
      const error = failure
      failure = null
      throw error instanceof Error ? error : new Error(`The ${name} page could not be loaded.`)
    }
    throw preload()
  }

  return Object.assign(Page, { preload })
}

/** Loads every page chunk once the browser has a quiet moment. */
export function preloadWhenIdle(pages: ReadonlyArray<{ preload: () => Promise<void> }>): () => void {
  if (typeof window === 'undefined') return () => {}
  const run = () => {
    for (const page of pages) void page.preload()
  }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 2500 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(run, 1200)
  return () => window.clearTimeout(id)
}
