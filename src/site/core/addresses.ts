/**
 * Where Syntax's two websites are. One build makes both pages side by side (index.html and community.html), so each
 * finds the other beside itself. A build that puts them apart names them with VITE_SYNTAX_APP_URL and
 * VITE_SYNTAX_COMMUNITY_URL, and each only knows the other by that address.
 */
const appRoot = () => {
  const base = import.meta.env.BASE_URL || '/'
  return new URL(base.endsWith('/') ? base : `${base}/`, location.origin)
}
const beside = (file: string) => (typeof location === 'undefined' ? file : new URL(file, appRoot()).href.split('#')[0]!)

export const APP_URL: string = import.meta.env.VITE_SYNTAX_APP_URL || beside('./')
export const COMMUNITY_URL: string = import.meta.env.VITE_SYNTAX_COMMUNITY_URL || beside('./community.html')

/** The landing page (address.ts). */
export const WEBSITE_URL: string = import.meta.env.VITE_SYNTAX_WEBSITE_URL || beside('../')

/**
 * The names of the two browser tabs. Community opens Syntax in the tab it came from, so adding five lessons brings the
 * same Syntax forward five times and never opens five of them.
 */
export const APP_TAB = 'syntax-app'
export const COMMUNITY_TAB = 'syntax-community'

/** The screen in Syntax that takes something from Community into the Library. */
export const getPath = (kind: 'course' | 'bundle', id: string) => `/get/${kind}/${encodeURIComponent(id)}`

/** Opens the other website in its own named tab, or brings that tab forward with the new address. */
export function openSite(url: string, tab: string): void {
  const opened = window.open(url, tab)
  opened?.focus()
}
