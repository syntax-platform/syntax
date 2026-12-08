import { satisfiesRange } from './semver'

export type ExtensionDependencyMap = Record<string, string>

export interface ExtensionDescriptor {
  id: string
  name: string
  version: string
  requires?: ExtensionDependencyMap
  recommends?: ExtensionDependencyMap
}

export type DependencyIssueKind = 'missing' | 'mismatch' | 'cycle' | 'dependency-failed'

export interface DependencyIssue {
  extensionId: string
  extensionName: string
  version: string
  kind: DependencyIssueKind
  cause: string
  message: string
  nextStep: string
  requiredId?: string
  requiredRange?: string
  installedVersion?: string
  cycle?: readonly string[]
}

export interface DependencyResolution<T extends ExtensionDescriptor = ExtensionDescriptor> {
  order: T[]
  issues: DependencyIssue[]
}

export function resolveExtensionDependencies<T extends ExtensionDescriptor>(
  items: readonly T[],
): DependencyResolution<T> {
  const byId = new Map<string, T>()
  const sortedItems = items.slice().sort((a, b) => a.id.localeCompare(b.id))
  for (const item of sortedItems) {
    byId.set(item.id, item)
  }

  const issues: DependencyIssue[] = []
  const failedIds = new Set<string>()

  // 1. Direct requirement checks (missing or version mismatch).
  for (const item of sortedItems) {
    const reqs = item.requires ?? {}
    for (const [depId, range] of Object.entries(reqs)) {
      const target = byId.get(depId)
      if (!target) {
        failedIds.add(item.id)
        issues.push({
          extensionId: item.id,
          extensionName: item.name,
          version: item.version,
          kind: 'missing',
          cause: `missing_requirement:${depId}@${range}`,
          message: `${item.name} (${item.version}) needs ${depId} (${range}), which is not installed.`,
          nextStep: `Install ${depId} (${range}), or turn off ${item.name}.`,
          requiredId: depId,
          requiredRange: range,
        })
        break
      }
      if (!satisfiesRange(target.version, range)) {
        failedIds.add(item.id)
        issues.push({
          extensionId: item.id,
          extensionName: item.name,
          version: item.version,
          kind: 'mismatch',
          cause: `version_mismatch:${depId}@${range}:found:${target.version}`,
          message: `${item.name} (${item.version}) needs ${depId} (${range}), but version ${target.version} is installed.`,
          nextStep: `Update ${depId} to ${range}, or turn off ${item.name}.`,
          requiredId: depId,
          requiredRange: range,
          installedVersion: target.version,
        })
        break
      }
    }
  }

  // 2. Detect cycles among remaining extensions (using required edges).
  const state = new Map<string, 'visiting' | 'visited'>()
  const stack: string[] = []
  const cycleReported = new Set<string>()

  function dfs(id: string): void {
    state.set(id, 'visiting')
    stack.push(id)
    const item = byId.get(id)
    if (item) {
      for (const depId of Object.keys(item.requires ?? {}).sort()) {
        if (!byId.has(depId)) continue
        const depState = state.get(depId)
        if (depState === 'visiting') {
          const startIdx = stack.indexOf(depId)
          const cycle = [...stack.slice(startIdx), depId]
          const cycleText = cycle.join(' -> ')
          for (const memberId of cycle.slice(0, -1)) {
            if (cycleReported.has(memberId) || failedIds.has(memberId)) continue
            cycleReported.add(memberId)
            failedIds.add(memberId)
            const member = byId.get(memberId)!
            issues.push({
              extensionId: member.id,
              extensionName: member.name,
              version: member.version,
              kind: 'cycle',
              cause: `dependency_cycle:${cycleText}`,
              message: `${member.name} (${member.version}) is in a dependency cycle (${cycleText}).`,
              nextStep: `Remove or update one of the extensions in this cycle so they do not depend on each other.`,
              cycle,
            })
          }
        } else if (!depState) {
          dfs(depId)
        }
      }
    }
    stack.pop()
    state.set(id, 'visited')
  }

  for (const item of sortedItems) {
    if (!state.has(item.id)) {
      dfs(item.id)
    }
  }

  // 3. Propagate transitive failures: if B failed and A requires B, A cannot load.
  let changed = true
  while (changed) {
    changed = false
    for (const item of sortedItems) {
      if (failedIds.has(item.id)) continue
      for (const [depId, range] of Object.entries(item.requires ?? {})) {
        if (failedIds.has(depId)) {
          failedIds.add(item.id)
          changed = true
          const depName = byId.get(depId)?.name ?? depId
          issues.push({
            extensionId: item.id,
            extensionName: item.name,
            version: item.version,
            kind: 'dependency-failed',
            cause: `dependency_failed:${depId}`,
            message: `${item.name} (${item.version}) could not start because ${depName} did not load.`,
            nextStep: `Fix ${depName} first, or turn off ${item.name}.`,
            requiredId: depId,
            requiredRange: range,
          })
          break
        }
      }
    }
  }

  // 4. Topological sort of healthy extensions (honoring requires + present compatible recommends).
  const healthy = sortedItems.filter(item => !failedIds.has(item.id))
  const healthySet = new Set(healthy.map(item => item.id))
  const inDegree = new Map<string, number>()
  const dependents = new Map<string, string[]>()

  for (const item of healthy) {
    inDegree.set(item.id, 0)
    dependents.set(item.id, [])
  }

  for (const item of healthy) {
    const deps = new Set<string>()
    for (const depId of Object.keys(item.requires ?? {})) {
      if (healthySet.has(depId)) deps.add(depId)
    }
    for (const [recId, recRange] of Object.entries(item.recommends ?? {})) {
      if (healthySet.has(recId) && recId !== item.id) {
        const target = byId.get(recId)!
        if (satisfiesRange(target.version, recRange)) {
          // Only add soft ordering edge if it does not introduce a cycle with a required edge.
          const targetReqs = target.requires ?? {}
          if (!(item.id in targetReqs)) {
            deps.add(recId)
          }
        }
      }
    }
    for (const depId of deps) {
      dependents.get(depId)!.push(item.id)
      inDegree.set(item.id, (inDegree.get(item.id) ?? 0) + 1)
    }
  }

  const ready: string[] = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(id)
  }
  ready.sort()

  const order: T[] = []
  while (ready.length > 0) {
    const id = ready.shift()!
    order.push(byId.get(id)!)
    for (const nextId of dependents.get(id) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1
      inDegree.set(nextId, nextDeg)
      if (nextDeg === 0) {
        ready.push(nextId)
        ready.sort()
      }
    }
  }

  // If a recommends edge created a soft cycle, append any remaining healthy items deterministically.
  if (order.length < healthy.length) {
    const placed = new Set(order.map(item => item.id))
    for (const item of healthy) {
      if (!placed.has(item.id)) order.push(item)
    }
  }

  return { order, issues }
}
