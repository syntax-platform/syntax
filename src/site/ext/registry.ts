import { logInfo } from '../log'
import {
  popModInflight,
  pushModInflight,
  registerMod,
  reportModLoadFailure,
  type ModDefinition,
} from '../slots/registry'
import type { ExtensionDependencyMap } from './dependencies'
import { parseRequirementSpec, satisfiesRange } from './semver'

export interface ExtensionKit {
  readonly id: string
  readonly name: string
  readonly version: string
  registerMod(def: ModDefinition): () => void
  provide<T>(name: string, value: T): void
  require<T = Record<string, unknown>>(spec: string): T
  optional<T = Record<string, unknown>>(spec: string): T | undefined
}

export interface ExtensionDefinition {
  id: string
  name: string
  version: string
  requires?: ExtensionDependencyMap
  recommends?: ExtensionDependencyMap
  setup(kit: ExtensionKit): void | (() => void) | Promise<void | (() => void)>
}

export function defineExtension(def: ExtensionDefinition): ExtensionDefinition {
  return def
}

interface ActiveExtension {
  def: ExtensionDefinition
  provides: Map<string, unknown>
  disposers: Array<() => void>
}

const activeExtensions = new Map<string, ActiveExtension>()

function formatError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message
  if (typeof error === 'string' && error.trim()) return error
  return 'Unexpected error'
}

export function isValidExtensionDefinition(value: unknown): value is ExtensionDefinition {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    typeof candidate.version === 'string' &&
    candidate.version.trim().length > 0 &&
    typeof candidate.setup === 'function'
  )
}

function resolveProvided<T>(
  callerId: string,
  spec: string,
  required: boolean,
): T | undefined {
  const parsed = parseRequirementSpec(spec)
  if (!parsed) {
    if (!required) return undefined
    throw new Error(
      `Invalid require specifier "${spec}" from "${callerId}". Use "<extension>@<range>" or "<extension>/<thing>".`,
    )
  }

  const target = activeExtensions.get(parsed.id)
  if (!target) {
    if (!required) return undefined
    throw new Error(
      `"${callerId}" requires "${spec}", but "${parsed.id}" is not loaded. Install or enable "${parsed.id}" first.`,
    )
  }

  if (parsed.range && !satisfiesRange(target.def.version, parsed.range)) {
    if (!required) return undefined
    throw new Error(
      `"${callerId}" requires "${parsed.id}@${parsed.range}", but version ${target.def.version} is loaded. Update "${parsed.id}" to ${parsed.range}.`,
    )
  }

  if (parsed.thing) {
    if (!target.provides.has(parsed.thing)) {
      if (!required) return undefined
      throw new Error(
        `"${callerId}" requires "${parsed.id}/${parsed.thing}", which "${parsed.id}" (${target.def.version}) did not provide.`,
      )
    }
    return target.provides.get(parsed.thing) as T
  }

  const bag: Record<string, unknown> = {}
  for (const [thing, val] of target.provides.entries()) {
    bag[thing] = val
  }
  return Object.freeze(bag) as T
}

export function getActiveExtensionIds(): string[] {
  return [...activeExtensions.keys()]
}

export function getActiveExtensionVersion(id: string): string | null {
  return activeExtensions.get(id)?.def.version ?? null
}

export function getProvidedValue<T = unknown>(fullKey: string): T | undefined {
  const parsed = parseRequirementSpec(fullKey)
  if (!parsed || !parsed.thing) return undefined
  return activeExtensions.get(parsed.id)?.provides.get(parsed.thing) as T | undefined
}

export function unloadExtension(id: string): void {
  const entry = activeExtensions.get(id)
  if (!entry) return
  activeExtensions.delete(id)
  for (let i = entry.disposers.length - 1; i >= 0; i -= 1) {
    try {
      entry.disposers[i]!()
    } catch {
      // Never let a cleanup callback break host teardown.
    }
  }
  entry.provides.clear()
}

export function resetExtensionRegistry(): void {
  for (const id of [...activeExtensions.keys()]) {
    unloadExtension(id)
  }
}

export interface ActivateExtensionResult {
  ok: boolean
  error?: string
  unload: () => void
}

export async function activateExtension(
  def: ExtensionDefinition,
  extraDisposers: Array<() => void> = [],
): Promise<ActivateExtensionResult> {
  if (!isValidExtensionDefinition(def)) {
    return {
      ok: false,
      error: 'Extension entry did not export a valid defineExtension({ id, name, version, setup }) object.',
      unload: () => {},
    }
  }

  if (activeExtensions.has(def.id)) {
    unloadExtension(def.id)
  }

  const entry: ActiveExtension = {
    def,
    provides: new Map(),
    disposers: [...extraDisposers],
  }
  activeExtensions.set(def.id, entry)

  const kit: ExtensionKit = {
    id: def.id,
    name: def.name,
    version: def.version,
    registerMod(modDef: ModDefinition) {
      const dispose = registerMod({
        ...modDef,
        version: modDef.version ?? def.version,
      })
      entry.disposers.push(dispose)
      return dispose
    },
    provide<T>(name: string, value: T) {
      const prefix = `${def.id}/`
      if (!name.startsWith(prefix) || name.length <= prefix.length) {
        throw new Error(
          `Shared item "${name}" from "${def.id}" must be named "${def.id}/<thing>".`,
        )
      }
      const thing = name.slice(prefix.length)
      if (thing.includes('/')) {
        throw new Error(
          `Shared item "${name}" from "${def.id}" must use one slash: "${def.id}/<thing>".`,
        )
      }
      entry.provides.set(thing, value)
    },
    require<T = Record<string, unknown>>(spec: string): T {
      return resolveProvided<T>(def.id, spec, true) as T
    },
    optional<T = Record<string, unknown>>(spec: string): T | undefined {
      return resolveProvided<T>(def.id, spec, false)
    },
  }

  const frameId = pushModInflight(def.id, def.name, def.version, 'home.islands@1')
  try {
    const teardown = await def.setup(kit)
    if (typeof teardown === 'function') {
      entry.disposers.push(teardown)
    }
    popModInflight(frameId)
    logInfo('extensions', 'extension.loaded', `Loaded extension "${def.name}" (${def.version}).`, {
      extensionId: def.id,
      name: def.name,
      version: def.version,
      step: 'setup',
      provides: [...entry.provides.keys()].map(k => `${def.id}/${k}`),
    })
    return {
      ok: true,
      unload: () => unloadExtension(def.id),
    }
  } catch (err) {
    popModInflight(frameId)
    unloadExtension(def.id)
    const cause = formatError(err)
    reportModLoadFailure({
      modId: def.id,
      modName: def.name,
      modVersion: def.version,
      kind: 'load-error',
      step: 'setup',
      cause,
      message: `${def.name} (${def.version}) failed to start (${cause}) and was turned off.`,
      nextStep: `Check the extension logs or remove ${def.name}.`,
    })
    return {
      ok: false,
      error: cause,
      unload: () => {},
    }
  }
}
