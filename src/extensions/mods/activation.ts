import type {
  CourseProgress, ModCommand, ModContext, ModManifest, ModScreen,
  ModServiceRegistration, ModSlotContribution, RegisteredSlotEntry, SyntaxSoundCue,
} from '@syntax/sdk'
import { toast } from 'sonner'
import { syntaxLog } from '../../core/logger'
import { loadModStyles, type ModLoader } from './loader'
import { modData } from './repository'

type Cleanup = () => void | Promise<void>

export interface ActiveMod {
  manifest: ModManifest
  revision: string
  mode: ModLoader['mode']
  context: ModContext
  screens: Map<string, ModScreen>
  commands: Map<string, ModCommand>
  slots: Map<string, RegisteredSlotEntry>
  services: Map<string, ModServiceRegistration>
  dispose(): Promise<void>
}

interface HostActions {
  navigate: (path: string) => void
  playSound: (cue: SyntaxSoundCue) => void
  getService: (id: string) => ModServiceRegistration['api'] | undefined
  changed: () => void
}

export function modScreenPath(id: string, screenId: string) {
  return `/mod/${encodeURIComponent(id)}/${encodeURIComponent(screenId)}`
}

export async function activateMod(
  manifest: ModManifest, revision: string, loader: ModLoader,
  host: HostActions, devState: Record<string, unknown> = {},
): Promise<ActiveMod> {
  const controller = new AbortController()
  const signal = controller.signal
  const cleanups = new Set<Cleanup>()
  const screens = new Map<string, ModScreen>()
  const commands = new Map<string, ModCommand>()
  const slots = new Map<string, RegisteredSlotEntry>()
  const services = new Map<string, ModServiceRegistration>()
  const { id, version } = manifest
  const storage = modData(id)
  const progress = modData('progress:' + id)

  function track(cleanup: Cleanup) {
    signal.throwIfAborted()
    cleanups.add(cleanup)
    return () => {
      if (!cleanups.delete(cleanup)) return
      try {
        Promise.resolve(cleanup()).catch(error => syntaxLog.warn(`mod:${id}`, 'Cleanup failed.', error))
      } catch (error) {
        syntaxLog.warn(`mod:${id}`, 'Cleanup failed.', error)
      }
    }
  }

  function register<T>(map: Map<string, T>, key: string, value: T) {
    signal.throwIfAborted()
    if (!key || map.has(key)) throw new Error(`Duplicate or empty contribution ID "${key}" in ${id}.`)
    map.set(key, value)
    host.changed()
    return track(() => {
      map.delete(key)
      host.changed()
    })
  }

  const context: ModContext = {
    id, version, signal, devState, storage,
    progress: {
      get: () => progress.get<CourseProgress>(),
      async set(next) {
        if (next === null) await progress.delete()
        else await progress.set(next)
        host.changed()
      },
      async clear() {
        await progress.clear()
        host.changed()
      },
    },
    registerScreen: screen => register(screens, screen.id, screen),
    registerCommand: command => register(commands, command.id, command),
    registerSlot<TContext>(slot: ModSlotContribution<TContext>) {
      return register(slots, slot.id, {
        ownerId: id,
        revision,
        contribution: slot as unknown as RegisteredSlotEntry['contribution'],
      })
    },
    registerService: service => register(services, service.id, service),
    getService: <T extends Record<string, unknown>>(serviceId: string) => (services.get(serviceId)?.api ?? host.getService(serviceId)) as T | undefined,
    registerEvent(target: EventTarget, type: string, listener: EventListener, options?: AddEventListenerOptions) {
      signal.throwIfAborted()
      target.addEventListener(type, listener, options)
      return track(() => target.removeEventListener(type, listener, options))
    },
    registerTimeout(fn, ms) {
      signal.throwIfAborted()
      const timeout = window.setTimeout(() => { remove(); fn() }, ms)
      const remove = track(() => window.clearTimeout(timeout))
      return remove
    },
    registerInterval(fn, ms) {
      signal.throwIfAborted()
      const interval = window.setInterval(fn, ms)
      return track(() => window.clearInterval(interval))
    },
    onDispose: cleanup => { track(cleanup) },
    addStyle(css, styleId) {
      signal.throwIfAborted()
      const element = document.createElement('style')
      element.dataset.syntaxMod = id
      if (styleId) element.dataset.styleId = styleId
      element.textContent = css
      document.head.append(element)
      return track(() => element.remove())
    },
    assetUrl: loader.assetUrl,
    navigate: host.navigate,
    openScreen: screenId => host.navigate(modScreenPath(id, screenId)),
    playSound: host.playSound,
    toast: {
      info: message => { toast.info(message) },
      success: message => { toast.success(message) },
      error: message => { toast.error(message) },
    },
  }

  async function dispose() {
    if (signal.aborted) return
    controller.abort()
    const callbacks = [...cleanups].reverse()
    cleanups.clear()
    for (const cleanup of callbacks) {
      try {
        await cleanup()
      } catch (error) {
        syntaxLog.warn(`mod:${id}`, 'Cleanup failed.', error)
      }
    }
    loader.dispose()
  }

  try {
    track(await loadModStyles((manifest.styles ?? []).map(loader.assetUrl), signal))
    const mod = await loader.load()
    await mod.activate(context)
    return { manifest, revision, mode: loader.mode, context, screens, commands, slots, services, dispose }
  } catch (error) {
    await dispose()
    throw error
  }
}
