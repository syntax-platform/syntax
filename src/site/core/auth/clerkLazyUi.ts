import { loadClerkUIScript } from '@clerk/shared/loadClerkJsScript'
import type { ClerkUIConstructor, ClerkUIInstance, ComponentControls } from '@clerk/shared/ui'
import { logError, logInfo } from '../log'
import { whenCalm } from '../whenCalm'

/**
 * Clerk ships in two scripts: clerk-js (session, user, sign-in state) and the
 * Clerk UI bundle (the sign-in and account modals). By default both download
 * and run during the first seconds, and the UI bundle alone is several long
 * tasks in the middle of the first scroll, although its modals are only needed
 * when someone presses Sign in or Account.
 *
 * clerk-js keeps state up front exactly as before, so the account button shows
 * the right state on the first screen. The UI is handed to Clerk as this
 * stand-in: Clerk constructs it at load and only ever reaches the real UI
 * through `ensureMounted()` (the ClerkUIInstance contract in @clerk/shared).
 * The real bundle loads at the first calm moment after load, or at once when
 * Clerk first needs it (a sign-in or account click), whichever comes first.
 *
 * Right after load @clerk/react pushes the appearance and localization through
 * `updateProps`. Those are kept and replayed onto the real UI when it exists,
 * so they do not pull the bundle in early. Every other control (open a modal,
 * mount a component, ...) loads the real UI and is forwarded to it.
 */

type ConstructorArgs = ConstructorParameters<ClerkUIConstructor>

interface LazyUiState {
  publishableKey: string
  load: Promise<ClerkUIConstructor> | null
}

const failureListeners = new Set<() => void>()

/** Tells the sign-in screen at once when Clerk's form cannot load, instead of letting it wait. */
export function onClerkUiFailed(listener: () => void): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

const state: LazyUiState = { publishableKey: '', load: null }

function loadRealClerkUi(reason: 'calm' | 'needed'): Promise<ClerkUIConstructor> {
  if (state.load) return state.load
  const startedAt = performance.now()
  logInfo('auth', 'auth.ui_load_start', 'Loading the Clerk sign-in screens.', { reason })
  state.load = loadClerkUIScript({ publishableKey: state.publishableKey })
    .then(() => {
      const ctor = (globalThis as { __internal_ClerkUICtor?: ClerkUIConstructor }).__internal_ClerkUICtor
      if (!ctor) throw new Error('Clerk UI script loaded without registering its constructor')
      logInfo('auth', 'auth.ui_load_done', 'Clerk sign-in screens are ready.', {
        reason,
        ms: Math.round(performance.now() - startedAt),
      })
      return ctor
    })
    .catch((err: unknown) => {
      // Let a later click try again instead of keeping a failed promise.
      state.load = null
      logError('auth', 'auth.ui_load_failed', 'Could not load the Clerk sign-in screens.', {
        reason,
        error: err instanceof Error ? err.message : String(err),
      })
      if (reason === 'needed') for (const listener of [...failureListeners]) listener()
      throw err
    })
  return state.load
}

const instances = new Set<LazyClerkUi>()

type Forwarded = Exclude<keyof ComponentControls, 'updateProps'>
const FORWARDED: readonly Forwarded[] = [
  'mountComponent',
  'unmountComponent',
  'openModal',
  'closeModal',
  'openDrawer',
  'closeDrawer',
  'prefetch',
  'mountImpersonationFab',
  'openProtectCheckModal',
]

class LazyClerkUi implements ClerkUIInstance {
  static get version(): string {
    return (globalThis as { __internal_ClerkUICtor?: ClerkUIConstructor }).__internal_ClerkUICtor?.version ?? ''
  }

  private readonly args: ConstructorArgs
  private real: Promise<ComponentControls> | null = null
  private realControls: ComponentControls | null = null
  private readonly pendingProps: Parameters<ComponentControls['updateProps']>[0][] = []
  private readonly facade: ComponentControls

  constructor(...args: ConstructorArgs) {
    this.args = args
    instances.add(this)
    const facade = {
      updateProps: props => {
        if (this.realControls) this.realControls.updateProps(props)
        else this.pendingProps.push(props)
      },
    } as ComponentControls
    for (const name of FORWARDED) {
      ;(facade as unknown as Record<string, (...a: unknown[]) => void>)[name] = (...a: unknown[]) => {
        this.mountReal().then(
          controls => {
            const fn = controls[name] as ((...b: unknown[]) => void) | undefined
            fn?.apply(controls, a)
          },
          // Already logged, and the sign-in screen has been told.
          () => {},
        )
      }
    }
    this.facade = facade
  }

  get version(): string {
    return LazyClerkUi.version
  }

  mountReal(preloadHint?: string): Promise<ComponentControls> {
    if (!this.real) {
      this.real = loadRealClerkUi('needed')
        .then(Ctor => new Ctor(...this.args).ensureMounted(preloadHint ? { preloadHint } : undefined))
        .then(controls => {
          this.realControls = controls
          for (const props of this.pendingProps.splice(0)) controls.updateProps(props)
          return controls
        })
      // A failed load clears itself so the next call retries.
      this.real.catch(() => {
        this.real = null
      })
    }
    return this.real
  }

  ensureMounted(opts?: { preloadHint?: string }): Promise<ComponentControls> {
    if (this.realControls) return Promise.resolve(this.realControls)
    // A hint means Clerk is about to show something: start loading now.
    if (opts?.preloadHint) void this.mountReal(opts.preloadHint).catch(() => {})
    return Promise.resolve(this.facade)
  }
}

let calmScheduled = false

/**
 * The `ui` option for ClerkProvider. Also schedules the UI bundle for the first
 * calm moment, so a later Sign in click opens the modal without a wait.
 */
export function lazyClerkUi(publishableKey: string): { ClerkUI: ClerkUIConstructor } {
  state.publishableKey = publishableKey
  if (!calmScheduled && typeof window !== 'undefined') {
    calmScheduled = true
    // Load and mount the real UI at the first calm moment, so a later click
    // opens its modal as fast as before.
    whenCalm(() => {
      void loadRealClerkUi('calm')
        .then(() => Promise.all([...instances].map(ui => ui.mountReal())))
        .catch(() => {})
    }, { quietMs: 1200 })
  }
  return { ClerkUI: LazyClerkUi as unknown as ClerkUIConstructor }
}
