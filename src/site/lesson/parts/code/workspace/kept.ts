// Where a learner was in a workspace: the file and the cursor, and what the last run said. The code itself is the
// lesson's answer. Only the last few are kept, and one that would take much room goes without its results.
import type { Checked, Played, ResultTab } from './Results'

export const KEPT_KEY = 'syntax.workspace.kept.v1'
const MOST = 12
const ROOM = 40_000

export interface Kept {
  open: string
  place: 'task' | 'code' | 'results'
  tab: ResultTab
  cursors: Record<string, number>
  played: Played | null
  checked: Checked | null
  lastRun: ResultTab | null
}
type All = [id: string, kept: Kept][]

function readAll(): All {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEPT_KEY) ?? '[]')
    return Array.isArray(all) ? all.filter((one): one is All[number] => Array.isArray(one) && typeof one[0] === 'string' && !!one[1] && typeof one[1] === 'object') : []
  } catch {
    return []
  }
}

export function readKept(id: string): Kept | null {
  const kept = readAll().find(([of]) => of === id)?.[1]
  if (!kept || typeof kept.open !== 'string' || !kept.cursors) return null
  const played = Array.isArray(kept.played?.raw?.printed) ? kept.played : null
  const checked = Array.isArray(kept.checked?.run?.tests) ? kept.checked : null
  return { ...kept, played, checked }
}

export function keep(id: string, kept: Kept): void {
  const small = JSON.stringify(kept).length > ROOM ? { ...kept, played: null, checked: null, lastRun: null } : kept
  // A browser that keeps nothing, or is full, still has the lesson as it is.
  try { localStorage.setItem(KEPT_KEY, JSON.stringify([[id, small], ...readAll().filter(([of]) => of !== id)].slice(0, MOST))) } catch { /* nothing to do */ }
}
