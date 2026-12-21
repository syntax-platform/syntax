/* The site's tabs, worked out once and drawn by both the desktop bar and the phone bar. */

export type MainTabKey = 'home' | 'library'

export interface MainTab {
  key: MainTabKey
  label: string
  path: string
}

const TABS: readonly MainTab[] = [
  { key: 'home', label: 'Home', path: '/' },
  { key: 'library', label: 'Library', path: '/library' },
]

export function useMainTabs(): readonly MainTab[] {
  return TABS
}

/** The tab an address belongs to, or null when it belongs to none. */
export function tabOfPath(path: string | null | undefined): MainTabKey | null {
  if (!path) return null
  const clean = path.split('?')[0] ?? path
  if (clean === '/' || clean === '/welcome') return 'home'
  if (clean === '/library' || clean === '/installed' || clean === '/others') return 'library'
  return null
}
