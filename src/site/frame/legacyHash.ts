import { isClerkStep, readFormAddress } from '../welcome/returnPath'

/**
 * Converts a legacy `#/...` hash URL to a clean History API path, preserving query parameters.
 * Leaves Clerk's own hash steps (`#/sign-in`, `#/verify-email-address`, etc.) and plain in-page
 * anchors (`#site-main-content`) untouched.
 *
 * Returns the clean path + search (e.g. `/connect?client_id=123`) when a migration happened,
 * or `null` when the URL was already clean or did not need migration.
 */
export function resolveLegacyHashUrl(pathname: string, search: string, hash: string): string | null {
  if (!hash.startsWith('#/')) return null
  if (readFormAddress(hash)) return null

  const raw = hash.slice(1) // starts with '/'
  const qIdx = raw.indexOf('?')
  const hashPath = (qIdx >= 0 ? raw.slice(0, qIdx) : raw) || '/'
  if (isClerkStep(hashPath)) return null

  const hashSearch = qIdx >= 0 ? raw.slice(qIdx + 1) : ''
  const existingSearch = search.startsWith('?') ? search.slice(1) : search

  let mergedSearch = ''
  if (existingSearch && hashSearch) {
    const params = new URLSearchParams(existingSearch)
    for (const [key, value] of new URLSearchParams(hashSearch)) {
      params.set(key, value)
    }
    mergedSearch = params.toString()
  } else {
    mergedSearch = hashSearch || existingSearch
  }

  // If the current pathname already has a non-root base, keep it only when hashPath is '/'
  // Otherwise replace with the clean hashPath directly.
  const targetPath = hashPath.startsWith('/') ? hashPath : `/${hashPath}`
  void pathname
  return mergedSearch ? `${targetPath}?${mergedSearch}` : targetPath
}

/**
 * Runs on app boot (and on hashchange) to smoothly migrate legacy `#/...` URLs
 * via `history.replaceState` without reloading the page.
 */
export function migrateLegacyHashUrl(): string | null {
  if (typeof window === 'undefined') return null
  const next = resolveLegacyHashUrl(window.location.pathname, window.location.search, window.location.hash)
  if (!next) return null
  try {
    window.history.replaceState(window.history.state, '', next)
  } catch {
    // Ignore in restricted environments.
  }
  return next
}
