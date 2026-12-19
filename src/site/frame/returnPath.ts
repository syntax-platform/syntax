/** A part of Syntax with a name and a header of its own: Syntax Create and Syntax Community. */
export type SubSite = 'create' | 'community'

/** Where a sub-site's Back goes: the last screen outside it. */
export interface ReturnPath {
  path: string
  label: string
}

const keyOf = (site: SubSite) => `syntax.${site}.return`
const memory: Partial<Record<SubSite, ReturnPath>> = {}

export function rememberReturn(site: SubSite, path: string, label: string): void {
  if (!path || path.startsWith(`/${site}`)) return
  const next = { path, label: label.trim() || 'Home' }
  memory[site] = next
  try {
    sessionStorage.setItem(keyOf(site), JSON.stringify(next))
  } catch {
    // The copy in memory still works for this tab.
  }
}

export function readReturn(site: SubSite): ReturnPath {
  const known = memory[site]
  if (known) return known
  try {
    const saved = JSON.parse(sessionStorage.getItem(keyOf(site)) ?? 'null') as Partial<ReturnPath> | null
    if (typeof saved?.path === 'string' && saved.path.startsWith('/') && typeof saved.label === 'string') {
      return (memory[site] = { path: saved.path, label: saved.label })
    }
  } catch {
    // A broken note falls back to Home.
  }
  return { path: '/', label: 'Home' }
}
