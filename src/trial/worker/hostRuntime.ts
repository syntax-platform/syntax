import { logError, logInfo, logWarn } from '../../site/log'
import {
  containsOutlet,
  validateUiNode,
  WORKER_TARGETS,
  type HostToWorkerMessage,
  type UiNode,
  type WorkerManifest,
  type WorkerPartId,
  type WorkerSlotId,
  type WorkerTargetId,
  type WorkerToHostMessage,
} from './protocol'

export interface WorkerModDescriptor {
  id: string
  name: string
  createWorker: () => Worker
}

export interface WorkerFault {
  modId: string
  modName: string
  target: WorkerTargetId | 'boot'
  kind: 'render-crash' | 'timeout' | 'invalid-output'
  message: string
}

export interface WorkerConflict {
  target: WorkerPartId
  targetLabel: string
  winnerId: string
  winnerName: string
  contenders: ReadonlyArray<{ modId: string; modName: string }>
}

export interface WorkerSystemSnapshot {
  safeMode: boolean
  readyCount: number
  faults: readonly WorkerFault[]
  conflicts: readonly WorkerConflict[]
  version: number
}

interface PendingReq {
  reqId: number
  target: WorkerTargetId
  op: 'add' | 'replace' | 'wrap'
  timer: ReturnType<typeof setTimeout>
  resolve: (map: Map<string, UiNode | null>) => void
}

interface LiveWorkerMod {
  desc: WorkerModDescriptor
  seq: number
  worker: Worker | null
  manifest: WorkerManifest | null
  disabled: boolean
  pending: Map<number, PendingReq>
  cache: Map<string, UiNode | null>
  initTimer: ReturnType<typeof setTimeout> | null
}

const WATCHDOG_TIMEOUT_MS = 250

const mods = new Map<string, LiveWorkerMod>()
const faultsByMod = new Map<string, WorkerFault>()
const preferredWinnerByTarget = new Map<WorkerPartId, string>()
const loggedConflicts = new Set<string>()
const listeners = new Set<() => void>()

let seqCounter = 0
let reqCounter = 0
let version = 0
let safeMode = false

let cachedSnapshot: WorkerSystemSnapshot = Object.freeze({
  safeMode: false,
  readyCount: 0,
  faults: Object.freeze([]),
  conflicts: Object.freeze([]),
  version: 0,
})

function activeReadyMods(): LiveWorkerMod[] {
  if (safeMode) return []
  return [...mods.values()]
    .filter(m => !m.disabled && m.manifest !== null && m.worker !== null)
    .sort((a, b) => a.seq - b.seq)
}

function computeConflicts(): WorkerConflict[] {
  const conflicts: WorkerConflict[] = []
  const active = activeReadyMods()
  for (const spec of Object.values(WORKER_TARGETS)) {
    if (spec.kind !== 'part') continue
    const partId = spec.id as WorkerPartId
    const replacers = active.filter(m => m.manifest!.replace.includes(partId))
    if (replacers.length > 1) {
      const pref = preferredWinnerByTarget.get(partId)
      const winner = (pref ? replacers.find(m => m.desc.id === pref) : null) ?? replacers[0]!
      const contenders = replacers.map(m => ({ modId: m.desc.id, modName: m.desc.name }))
      conflicts.push(
        Object.freeze({
          target: partId,
          targetLabel: spec.label,
          winnerId: winner.desc.id,
          winnerName: winner.desc.name,
          contenders: Object.freeze(contenders),
        }),
      )
      const key = `${partId}:${winner.desc.id}:${contenders.map(c => c.modId).join(',')}`
      if (!loggedConflicts.has(key)) {
        loggedConflicts.add(key)
        logWarn(
          'trial.worker',
          'worker.replacement_conflict',
          `Multiple worker mods replace "${spec.label}". Showing "${winner.desc.name}".`,
          { target: partId, winner: winner.desc.id, contenders: contenders.map(c => c.modId) },
        )
      }
    }
  }
  return conflicts
}

function emit(): void {
  version += 1
  cachedSnapshot = Object.freeze({
    safeMode,
    readyCount: activeReadyMods().length,
    faults: Object.freeze([...faultsByMod.values()]),
    conflicts: Object.freeze(computeConflicts()),
    version,
  })
  for (const fn of listeners) fn()
}

function terminateLiveMod(live: LiveWorkerMod): void {
  if (live.initTimer) {
    clearTimeout(live.initTimer)
    live.initTimer = null
  }
  for (const pending of live.pending.values()) {
    clearTimeout(pending.timer)
    pending.resolve(new Map())
  }
  live.pending.clear()
  if (live.worker) {
    live.worker.terminate()
    live.worker = null
  }
  live.cache.clear()
}

function faultWorkerMod(
  live: LiveWorkerMod,
  target: WorkerTargetId | 'boot',
  kind: WorkerFault['kind'],
  detail: string,
): void {
  if (live.disabled) return
  live.disabled = true
  terminateLiveMod(live)
  const label = target === 'boot' ? 'startup' : WORKER_TARGETS[target].label
  const message =
    kind === 'timeout'
      ? `${live.desc.name} stopped responding in ${label} (exceeded ${WATCHDOG_TIMEOUT_MS}ms) and was turned off.`
      : `${live.desc.name} failed in ${label} (${detail}) and was turned off.`
  const fault: WorkerFault = {
    modId: live.desc.id,
    modName: live.desc.name,
    target,
    kind,
    message,
  }
  faultsByMod.set(live.desc.id, fault)
  logError('trial.worker', `worker.${kind}`, message, {
    modId: live.desc.id,
    target,
    kind,
    detail,
  })
  emit()
}

function startWorker(live: LiveWorkerMod): void {
  if (safeMode || live.disabled) return
  try {
    const worker = live.desc.createWorker()
    live.worker = worker

    live.initTimer = setTimeout(() => {
      faultWorkerMod(live, 'boot', 'timeout', 'worker did not finish startup in time')
    }, WATCHDOG_TIMEOUT_MS * 4)

    worker.onerror = ev => {
      faultWorkerMod(live, 'boot', 'render-crash', ev.message || 'Uncaught worker error')
    }

    worker.onmessage = (ev: MessageEvent<WorkerToHostMessage>) => {
      const msg = ev.data
      if (msg.type === 'READY') {
        if (live.initTimer) {
          clearTimeout(live.initTimer)
          live.initTimer = null
        }
        for (const [target, bag] of Object.entries(msg.manifest.tokens ?? {})) {
          const spec = WORKER_TARGETS[target as WorkerTargetId]
          if (!spec?.allowTokens) {
            faultWorkerMod(live, 'boot', 'invalid-output', `Target ${target} does not accept tokens`)
            return
          }
          for (const key of Object.keys(bag ?? {})) {
            if (!key.startsWith('--sx-')) {
              faultWorkerMod(live, 'boot', 'invalid-output', `Invalid token ${key}`)
              return
            }
          }
        }
        live.manifest = msg.manifest
        logInfo('trial.worker', 'worker.ready', `Worker mod "${live.desc.name}" ready.`, {
          modId: live.desc.id,
        })
        emit()
        return
      }

      if (msg.type === 'ERROR') {
        faultWorkerMod(live, msg.target ?? 'boot', 'render-crash', msg.message)
        return
      }

      if (msg.type === 'RESULT_BATCH') {
        const req = live.pending.get(msg.reqId)
        if (!req) return
        clearTimeout(req.timer)
        live.pending.delete(msg.reqId)

        const out = new Map<string, UiNode | null>()
        for (const item of msg.results) {
          if (item.node !== null) {
            if (!validateUiNode(item.node)) {
              faultWorkerMod(live, req.target, 'invalid-output', 'Returned unsupported UI node')
              return
            }
            if (req.op === 'wrap' && !containsOutlet(item.node)) {
              faultWorkerMod(live, req.target, 'invalid-output', 'Wrapper omitted required Outlet')
              return
            }
          }
          live.cache.set(`${req.op}:${req.target}:${item.key}`, item.node)
          out.set(item.key, item.node)
        }
        req.resolve(out)
        emit()
      }
    }

    const initMsg: HostToWorkerMessage = { type: 'INIT' }
    worker.postMessage(initMsg)
  } catch (err) {
    faultWorkerMod(
      live,
      'boot',
      'render-crash',
      err instanceof Error ? err.message : String(err),
    )
  }
}

export function initWorkerSafeMode(): void {
  if (typeof window === 'undefined') return
  safeMode = new URLSearchParams(window.location.search).get('safe') === '1'
  emit()
}

export function registerWorkerMod(desc: WorkerModDescriptor): () => void {
  seqCounter += 1
  const live: LiveWorkerMod = {
    desc,
    seq: seqCounter,
    worker: null,
    manifest: null,
    disabled: false,
    pending: new Map(),
    cache: new Map(),
    initTimer: null,
  }
  mods.set(desc.id, live)
  startWorker(live)
  emit()
  return () => {
    terminateLiveMod(live)
    mods.delete(desc.id)
    faultsByMod.delete(desc.id)
    emit()
  }
}

export function reenableWorkerMod(modId: string): void {
  const live = mods.get(modId)
  if (!live) return
  live.disabled = false
  faultsByMod.delete(modId)
  startWorker(live)
  emit()
}

export function selectWorkerReplacementWinner(target: WorkerPartId, modId: string): void {
  preferredWinnerByTarget.set(target, modId)
  emit()
}

export function getWorkerPartPolicy(target: WorkerPartId): {
  hiddenBy: string | null
  winner: LiveWorkerMod | null
  wrappers: LiveWorkerMod[]
  tokens: Record<string, string>
} {
  const active = activeReadyMods()
  const hidden = active.find(m => m.manifest!.hide.includes(target as any)) ?? null
  const replacers = active.filter(m => m.manifest!.replace.includes(target))
  const pref = preferredWinnerByTarget.get(target)
  const winner =
    replacers.length > 0
      ? (pref ? replacers.find(m => m.desc.id === pref) : null) ?? replacers[0]!
      : null
  const wrappers = active.filter(m => m.manifest!.wrap.includes(target))
  const tokens: Record<string, string> = {}
  for (const m of active) {
    const bag = (m.manifest!.tokens as Record<string, Record<string, string> | undefined>)[target]
    if (bag) Object.assign(tokens, bag)
  }
  return {
    hiddenBy: hidden ? hidden.desc.id : null,
    winner,
    wrappers,
    tokens,
  }
}

export function getWorkerSlotContributors(target: WorkerSlotId): LiveWorkerMod[] {
  return activeReadyMods().filter(m => m.manifest!.add.includes(target))
}

export function dispatchWorkerBatch(
  live: LiveWorkerMod,
  op: 'add' | 'replace' | 'wrap',
  target: WorkerTargetId,
  items: Array<{ key: string; model: unknown }>,
): Promise<Map<string, UiNode | null>> {
  if (!live.worker || live.disabled) return Promise.resolve(new Map())
  reqCounter += 1
  const reqId = reqCounter
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      live.pending.delete(reqId)
      faultWorkerMod(live, target, 'timeout', `Render exceeded ${WATCHDOG_TIMEOUT_MS}ms`)
      resolve(new Map())
    }, WATCHDOG_TIMEOUT_MS)

    live.pending.set(reqId, { reqId, target, op, timer, resolve })
    const msg: HostToWorkerMessage = {
      type: 'RENDER_BATCH',
      reqId,
      op,
      target,
      items,
    }
    live.worker!.postMessage(msg)
  })
}

export function getCachedWorkerNode(
  modId: string,
  op: 'add' | 'replace' | 'wrap',
  target: WorkerTargetId,
  key: string,
): UiNode | null | undefined {
  return mods.get(modId)?.cache.get(`${op}:${target}:${key}`)
}

export function getWorkerSystemSnapshot(): WorkerSystemSnapshot {
  return cachedSnapshot
}

export function subscribeWorkerMods(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetWorkerRegistry(): void {
  for (const live of mods.values()) {
    terminateLiveMod(live)
  }
  mods.clear()
  faultsByMod.clear()
  preferredWinnerByTarget.clear()
  loggedConflicts.clear()
  seqCounter = 0
  safeMode = false
  emit()
}
