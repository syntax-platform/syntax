// The only import surface of the V1 runtime for the rest of the app. Core screens render from
// stored records and registries; nothing here needs extension code to have run.
import { toast } from 'sonner'
import { useSyncExternalStore } from 'react'
import { hostModules } from 'virtual:syntax/host-modules'
import { diagnostic, type Identifier } from '@syntax/api'
import { causeOf, type Diagnostics, type StartDecision } from '../../core/diagnostics'
import { channelStatePrefix } from '../../core/channelState'
import { ownerOfStack } from './loader'
import { createRuntime, type ExtensionRuntime } from './runtime'
import { openExtensionStorage } from './storage'

export type { ExtensionStatus, InstallOutcome } from './runtime'

interface ExtensionsState {
  runtime: ExtensionRuntime | null
  decision: StartDecision | null
  version: number
}

let state: ExtensionsState = { runtime: null, decision: null, version: 0 }
let started: Promise<void> | undefined
const listeners = new Set<() => void>()

function update(next: Partial<ExtensionsState> = {}) {
  state = { ...state, ...next, version: state.version + 1 }
  for (const listener of [...listeners]) listener()
}

/** Starts once per page. Resolves when every activation has settled or been marked slow; never rejects. */
export function startExtensions(diagnostics: Diagnostics): Promise<void> {
  started ??= (async () => {
    diagnostics.setAttribution(ownerOfStack)
    const decision = await diagnostics.decision
    update({ decision })
    if (decision.mode === 'recovery') return
    try {
      const storage = await openExtensionStorage(`${channelStatePrefix}syntax-extension-installs`)
      // Blob modules cannot resolve path-only URLs, so host modules need absolute ones.
      const host = Object.fromEntries(Object.entries(hostModules).map(([name, url]) => [name, new URL(url, window.location.href).href]))
      const runtime = createRuntime({
        diagnostics,
        storage,
        host,
        notify: notice => toast.error(notice.title, { id: `extension:${notice.extensionId ?? notice.code}`, description: notice.body, duration: Infinity }),
      })
      runtime.subscribe(() => update())
      for (const registry of Object.values(runtime.registries)) registry.subscribe(() => update())
      update({ runtime })
      window.__syntax = {
        ...window.__syntax!,
        extensions: {
          installFile: runtime.installFile,
          list: () => runtime.installs().map(({ id, revision, enabled }) => ({ id, revision, enabled })),
          status: runtime.status,
          enable: runtime.enable,
          disable: runtime.disable,
          uninstall: runtime.uninstall,
          ownedBy: runtime.ownedBy,
          runCommand: runV1Command,
        },
      }
      await runtime.start(decision)
    } catch (error) {
      const problem = diagnostic('STORAGE_UNAVAILABLE')
      diagnostics.log.emit({ level: 'error', event: 'storage.open.failed', phase: 'boot', code: problem.code, hint: problem.hint, cause: causeOf(error) })
    }
  })()
  return started
}

/** Runs a registered command inside the owning extension's journal step. */
export function runV1Command(id: Identifier): Promise<boolean> {
  return state.runtime?.runCommand(id) ?? Promise.resolve(false)
}

/** Re-renders when installs, statuses, registrations or the start decision change. */
export function useExtensions(): ExtensionsState {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}
