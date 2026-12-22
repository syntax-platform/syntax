/**
 * Where Syntax's two pages are. One build makes both side by side: the app (index.html) and Community (community.html).
 * They are found from the build's base, not from the open page, whose address may be several folders deep.
 */
const inBuild = (file: string) =>
  typeof location === 'undefined' ? file : new URL(`${import.meta.env.BASE_URL}${file}`, location.origin).href

export const APP_URL = inBuild('')
export const COMMUNITY_URL = inBuild('community.html')

/** The landing page (address.ts). */
export const WEBSITE_URL: string = import.meta.env.VITE_SYNTAX_WEBSITE_URL ?? '/'

/**
 * The names of the two browser tabs. Community opens Syntax in the tab it came from, so adding five lessons brings the
 * same Syntax forward five times and never opens five of them.
 */
export const APP_TAB = 'syntax-app'
export const COMMUNITY_TAB = 'syntax-community'

/** The address in Syntax that takes something from Community into the Library. */
export const getUrl = (kind: 'course' | 'bundle', id: string) => `${APP_URL}get/${kind}/${encodeURIComponent(id)}`

/** Opens the other page in its own named tab, or brings that tab forward with the new address. */
export function openSite(url: string, tab: string): void {
  const opened = window.open(url, tab)
  opened?.focus()
}
