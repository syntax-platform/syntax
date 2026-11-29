import { create } from 'zustand'
import { bindSyntaxSdkHost, parseModManifest, type ModManifest, type RegisteredSlotEntry, type ServiceHandle, type SyntaxSoundCue } from '@syntax/sdk'
import { SyntaxErrorBoundary } from '../../core/ErrorBoundary'
import { channelStateKey } from '../../core/channelState'
import { syntaxLog } from '../../core/logger'
import { playSyntaxSound } from '../native/sdkApi'
import { activateMod, type ActiveMod } from './activation'
import { createModLoader, urlModLoader, type ModLoader } from './loader'
import type { ModPackage } from './package'
import { deleteInstall, discardAssets, listInstalls, putInstall, stageAssets, type ModInstall } from './repository'

type InstallSummary = Omit<ModInstall, 'files'> & { mode?: ModLoader['mode']; dev?: true }
type HostState = {
  installs: readonly InstallSummary[]
  active: ReadonlyMap<string, ActiveMod>
  phase: 'loading' | 'ready' | 'safe-mode' | 'error'
  connection?: { origin: string; status: 'connecting' | 'connected' | 'error'; error?: string }
  error?: string
}

export const useMods = create<HostState>(() => ({
  installs: [], active: new Map(), phase: 'loading',
}))

const active = new Map<string, ActiveMod>()
const installs = new Map<string, ModInstall>()
let live: { source: EventSource; origin: string; id?: string; revision?: number } | undefined
let queue: Promise<unknown> = Promise.resolve()
let boot: Promise<void> | undefined
let navigator: ((path: string) => void) | undefined
const startupKey = channelStateKey('syntax.mod-startup.v3')
const serviceHandles = new Map<string, ServiceHandle<Record<string, unknown>>>()
const slots = new Map<string, RegisteredSlotEntry[]>()
const noSlots = Object.freeze([]) as readonly RegisteredSlotEntry[]
const unavailable = Object.freeze({ available: false })

function playModSound(cue: SyntaxSoundCue) {
  playSyntaxSound(cue === 'correct' || cue === 'incorrect' || cue === 'complete' ? cue : 'click')
}

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const work = queue.then(operation)
  queue = work.catch(() => undefined)
  return work
}

function refresh() {
  slots.clear()
  serviceHandles.clear()
  for (const [id, mod] of active) {
    for (const slot of mod.slots.values()) {
      const name = slot.contribution.slot
      const list = slots.get(name) ?? []
      list.push(slot)
      slots.set(name, list)
    }
    for (const service of mod.services.values()) {
      if (!serviceHandles.has(service.id)) {
        serviceHandles.set(service.id, { available: true, ownerId: id, version: service.version, api: service.api })
      }
    }
  }
  for (const list of slots.values()) list.sort((a, b) => (a.contribution.order ?? 0) - (b.contribution.order ?? 0))
  const publicInstalls: InstallSummary[] = [...installs.values()].map(({ files: _files, ...record }) => ({
    ...record, mode: active.get(record.manifest.id)?.mode,
  }))
  const dev = live?.id && active.get(live.id)
  if (dev && live) {
    publicInstalls.push({
      manifest: dev.manifest, revision: dev.revision, source: live.origin, enabled: true, dev: true, mode: dev.mode,
    })
  }
  useMods.setState({ installs: publicInstalls, active: new Map(active) })
}

bindSyntaxSdkHost({
  subscribe: useMods.subscribe,
  getTheme: () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  playSound: playModSound,
  getService: <T extends Record<string, unknown>>(id: string) => (serviceHandles.get(id) ?? unavailable) as ServiceHandle<T>,
  getSlotEntries: name => slots.get(name) ?? noSlots,
  renderSlotEntry(entry, context) {
    const Component = entry.contribution.component
    return (
      <SyntaxErrorBoundary scope={entry.contribution.slot} extensionName={active.get(entry.ownerId)?.manifest.name}
        onError={error => { void reportModFailure(entry.ownerId, entry.revision, error).catch(logError) }}>
        <Component context={context} ownerId={entry.ownerId} slot={entry.contribution.slot} />
      </SyntaxErrorBoundary>
    )
  },
})

const host = {
  navigate: (path: string) => navigator?.(path),
  playSound: playModSound,
  getService: (id: string) => serviceHandles.get(id)?.api,
  changed: refresh,
}

export function setModNavigator(next?: (path: string) => void) { navigator = next }

async function start(record: ModInstall, loader: ModLoader, beforeCommit?: () => Promise<void>) {
  const id = record.manifest.id
  const previous = active.get(id)
  const missing = (record.manifest.requires ?? []).filter(dependency => !active.has(dependency))
  if (missing.length) {
    loader.dispose()
    throw new Error(`Requires enabled mods: ${missing.join(', ')}.`)
  }
  let committed = false
  const mod = await activateMod(record.manifest, record.revision, loader, {
    ...host, changed: () => { if (committed) refresh() },
  }, previous?.context.devState)
  try {
    await beforeCommit?.()
  } catch (error) {
    await mod.dispose()
    throw error
  }
  await previous?.dispose()
  active.set(id, mod)
  committed = true
  refresh()
}

async function stop(id: string) {
  const previous = active.get(id)
  active.delete(id)
  await previous?.dispose()
  refresh()
}

function errorMessage(error: unknown) { return error instanceof Error ? error.message : String(error) }
function logError(error: unknown) { syntaxLog.warn('mods', errorMessage(error), error) }

async function quarantine(record: ModInstall, error: unknown) {
  const failed = { ...record, enabled: false, failure: errorMessage(error) }
  await putInstall(failed, record.revision)
  installs.set(record.manifest.id, failed)
  await stop(record.manifest.id)
}

export function bootMods(safeMode: boolean) {
  boot ??= enqueue(async () => {
    for (const record of await listInstalls()) installs.set(record.manifest.id, record)
    refresh()
    if (safeMode) {
      useMods.setState({ phase: 'safe-mode' })
      return
    }
    const interrupted = sessionStorage.getItem(startupKey)
    sessionStorage.removeItem(startupKey)
    const pending = [...installs.values()].filter(record => record.enabled)
    for (const record of pending.slice()) {
      if (interrupted === record.revision) {
        await quarantine(record, new Error('Syntax was interrupted while starting this mod.'))
        pending.splice(pending.indexOf(record), 1)
      }
    }
    while (pending.length) {
      const next = pending.findIndex(record => (record.manifest.requires ?? []).every(id => active.has(id)))
      const [record] = pending.splice(Math.max(0, next), 1)
      sessionStorage.setItem(startupKey, record.revision)
      try {
        await start(record, await createModLoader(record))
      } catch (error) {
        await quarantine(record, error)
      } finally {
        sessionStorage.removeItem(startupKey)
      }
    }
    useMods.setState({ phase: 'ready' })
  }).catch(error => {
    logError(error)
    useMods.setState({ phase: 'error', error: errorMessage(error) })
  })
  return boot
}

function requireReady() {
  if (useMods.getState().phase !== 'ready') throw new Error('Mods are unavailable until Syntax starts normally.')
}

export function installMod(pkg: ModPackage) {
  return enqueue(async () => {
    requireReady()
    const id = pkg.manifest.id
    if (live?.id === id) throw new Error('Disconnect the live project before installing this mod.')
    const existing = installs.get(id)
    const record: ModInstall = { ...pkg, revision: crypto.randomUUID(), enabled: true }
    await stageAssets(record)
    try {
      await start(record, await createModLoader(record), async () => {
        await putInstall(record, existing?.revision)
        installs.set(id, record)
      })
    } catch (error) {
      await discardAssets(record.revision)
      throw error
    }
  })
}

export function setModEnabled(id: string, enabled: boolean) {
  return enqueue(async () => {
    const record = installs.get(id)
    if (!record || record.enabled === enabled) return
    const next = { ...record, enabled, failure: undefined }
    if (enabled) {
      requireReady()
      try {
        await start(next, await createModLoader(next), async () => {
          await putInstall(next, record.revision)
          installs.set(id, next)
        })
      } catch (error) {
        await quarantine(record, error)
        throw error
      }
    } else {
      await putInstall(next, record.revision)
      installs.set(id, next)
      await stop(id)
    }
  })
}

export function uninstallMod(id: string) {
  return enqueue(async () => {
    const record = installs.get(id)
    if (!record) return
    await deleteInstall(record)
    installs.delete(id)
    await stop(id)
  })
}

export function reportModFailure(id: string, revision: string, error: unknown) {
  return enqueue(async () => {
    if (active.get(id)?.revision !== revision) return
    const record = installs.get(id)
    if (record) await quarantine(record, error)
    else {
      await stop(id)
      if (live) useMods.setState({
        connection: { origin: live.origin, status: 'error', error: errorMessage(error) },
      })
    }
  })
}

export function connectModDev(value: string) {
  requireReady()
  const url = new URL(value)
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.protocol !== 'http:') {
    throw new Error('Use the loopback URL printed by syntax dev.')
  }
  const origin = url.origin
  void disconnectModDev().catch(logError)
  const source = new EventSource(origin + '/__syntax-dev-events')
  const connection = { source, origin } as NonNullable<typeof live>
  live = connection
  useMods.setState({ connection: { origin, status: 'connecting' } })
  source.addEventListener('build', (event: MessageEvent<string>) => {
    void enqueue(async () => {
      if (live !== connection) return
      const data = JSON.parse(event.data) as { manifest: ModManifest; revision: number; base: string }
      const manifest = parseModManifest(data.manifest)
      if (installs.has(manifest.id)) throw new Error('Remove the installed copy before starting a live project with this ID.')
      if (!Number.isSafeInteger(data.revision) || data.base !== `/r/${data.revision}/`) throw new Error('Invalid local build metadata.')
      if (connection.revision === data.revision && active.has(manifest.id)) return
      const base = new URL(data.base, origin)
      const record = { manifest, source: origin, revision: crypto.randomUUID(), files: new Map<string, Blob>(), enabled: true }
      if (connection.id && connection.id !== manifest.id) await stop(connection.id)
      await start(record, urlModLoader(base, manifest, 'dev'))
      connection.id = manifest.id
      connection.revision = data.revision
      refresh()
      useMods.setState({ connection: { origin, status: 'connected' } })
    }).catch(error => {
      if (live === connection) useMods.setState({ connection: { origin, status: 'error', error: errorMessage(error) } })
    })
  })
  source.addEventListener('build-error', (event: MessageEvent<string>) => {
    if (live === connection) useMods.setState({ connection: { origin, status: 'error', error: JSON.parse(event.data).message } })
  })
  source.onerror = () => {
    if (live === connection) useMods.setState({ connection: { origin, status: 'error', error: 'Waiting for the local dev server.' } })
  }
}

export function disconnectModDev() {
  const previous = live
  previous?.source.close()
  live = undefined
  useMods.setState({ connection: undefined })
  return enqueue(async () => { if (previous?.id) await stop(previous.id) })
}

export async function runModCommand(ownerId: string, id: string) {
  const mod = active.get(ownerId)
  const command = mod?.commands.get(id)
  if (!mod || !command) return
  try {
    await command.run()
  } catch (error) {
    await reportModFailure(ownerId, mod.revision, error)
    throw error
  }
}
