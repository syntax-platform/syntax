import { logInfo } from './log'
import { RETIRING, isCut } from '@syntax-platform/course/retiring'
import { tellRetired } from './retiring'

export type PreferredChannel = 'stable' | 'beta'

export const CHANNEL_PREFERENCE_KEY = 'syntax.channel-preference.v1'
export const CHANNEL_COOKIE_NAME = 'syntax_channel'
/** An earlier build saved the Beta choice here, only ever as 'beta'. Moved at start-up, never written. */
export const OLDER_CHANNEL_PREFERENCE_KEY = 'syntax.channel.preferred.v1'

const DEFAULT_STABLE_ORIGIN = 'https://app.syntax1.one'
const DEFAULT_BETA_ORIGIN = 'https://beta.syntax1.one'
const COOKIE_MAX_AGE_SECONDS = 31_536_000

function configuredOrigin(envValue: string | undefined, fallback: string): string {
  const cleaned = (envValue ?? '').trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(cleaned) ? cleaned : fallback
}

function rootCookieDomain(hostname: string): string | null {
  const host = hostname.toLowerCase()
  if (host.startsWith('app.') && host.indexOf('.', 4) > 0) return `.${host.slice(4)}`
  if (host.startsWith('beta.') && host.indexOf('.', 5) > 0) return `.${host.slice(5)}`
  return null
}

function readCookiePreference(): PreferredChannel | null {
  if (typeof document === 'undefined') return null
  try {
    const match = /(?:^|;\s*)syntax_channel=(beta|stable)(?:;|$)/.exec(document.cookie || '')
    return match ? (match[1] as PreferredChannel) : null
  } catch {
    return null
  }
}

/**
 * Moves a Beta choice an earlier build saved under the older key to today's key, unless today's key already holds a
 * choice, and deletes the older key. Runs once at start-up. From the cut-off (older-channel-key) the older key is only
 * deleted, and the person is told to choose Beta again.
 */
export function upgradeOlderChannelPreference(now = Date.now()): void {
  try {
    const older = localStorage.getItem(OLDER_CHANNEL_PREFERENCE_KEY)
    if (older === null) return
    localStorage.removeItem(OLDER_CHANNEL_PREFERENCE_KEY)
    if (older !== 'beta' || localStorage.getItem(CHANNEL_PREFERENCE_KEY) !== null) return
    if (isCut(RETIRING['older-channel-key'], now)) return tellRetired('older-channel-key')
    localStorage.setItem(CHANNEL_PREFERENCE_KEY, 'beta')
  } catch {
    // Storage blocked: there is nothing saved to move.
  }
}

/** Reads the learner's saved release channel preference (`beta` or `stable`). */
export function readChannelPreference(): PreferredChannel {
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(CHANNEL_PREFERENCE_KEY) : null
    if (stored === 'beta' || stored === 'stable') return stored
  } catch {
    // Storage blocked: fall back to the shared subdomain cookie.
  }
  return readCookiePreference() ?? 'stable'
}

/** Persists the learner's channel preference in localStorage and the shared parent-domain cookie. */
export function writeChannelPreference(
  next: PreferredChannel,
  locationLike?: { hostname: string; protocol: string },
): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CHANNEL_PREFERENCE_KEY, next)
    }
  } catch {
    // Storage blocked: cookie + query handoff still carry the switch.
  }

  if (typeof document === 'undefined') return
  try {
    const loc = locationLike ?? (typeof window !== 'undefined' ? window.location : null)
    const domain = loc ? rootCookieDomain(loc.hostname) : null
    const secure = loc?.protocol === 'https:' ? '; Secure' : ''
    const domainAttr = domain ? `; Domain=${domain}` : ''
    document.cookie = `${CHANNEL_COOKIE_NAME}=${next}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${domainAttr}${secure}`
  } catch {
    // Cookie writes blocked: query handoff still carries the switch.
  }
}

/**
 * Computes the destination URL for switching to Stable or Beta. It keeps the page the learner is on (path, query and
 * any in-page anchor) and adds the `?channel=` handoff, so the target origin saves the choice before it draws and never
 * bounces back. `keepPage: false` lands on the home page instead, for leaving a broken screen.
 */
export function channelTargetUrl(
  target: PreferredChannel,
  options?: { currentHref?: string; keepPage?: boolean },
): string {
  const currentHref = options?.currentHref ?? (typeof window !== 'undefined' ? window.location.href : '')
  const keepPage = options?.keepPage ?? true
  let baseOrigin =
    target === 'beta'
      ? configuredOrigin(import.meta.env?.VITE_SYNTAX_BETA_ORIGIN, DEFAULT_BETA_ORIGIN)
      : configuredOrigin(import.meta.env?.VITE_SYNTAX_APP_ORIGIN, DEFAULT_STABLE_ORIGIN)
  let path = '/'
  let params = new URLSearchParams()
  let hash = ''

  if (currentHref) {
    try {
      const url = new URL(currentHref)
      const host = url.hostname.toLowerCase()
      const port = url.port ? `:${url.port}` : ''
      if (host.startsWith('app.') && host.indexOf('.', 4) > 0) {
        baseOrigin = `${url.protocol}//${target === 'beta' ? 'beta' : 'app'}.${host.slice(4)}${port}`
      } else if (host.startsWith('beta.') && host.indexOf('.', 5) > 0) {
        baseOrigin = `${url.protocol}//${target === 'beta' ? 'beta' : 'app'}.${host.slice(5)}${port}`
      }
      if (keepPage) {
        path = url.pathname || '/'
        params = new URLSearchParams(url.search)
        hash = url.hash
      }
    } catch {
      // Fall back to the home page on the canonical origin.
    }
  }

  params.set('channel', target)
  return `${baseOrigin}${path}?${params.toString()}${hash}`
}

/**
 * Switches the learner to Stable or Beta: saves the preference locally and in the shared cookie,
 * logs the transition, and navigates to the target channel with a loop-safe handoff parameter.
 */
export function switchChannel(
  target: PreferredChannel,
  options?: { keepPage?: boolean; source?: 'settings' | 'error'; navigate?: (url: string) => void },
): string {
  writeChannelPreference(target)
  const destination = channelTargetUrl(target, { keepPage: options?.keepPage ?? true })
  const source = options?.source ?? 'settings'
  logInfo(
    'channel',
    source === 'error' ? 'channel.switched_from_error' : 'channel.switched',
    `Switched Syntax release channel to ${target}.`,
    { target, source, destination },
  )
  if (options?.navigate) {
    options.navigate(destination)
  } else if (typeof window !== 'undefined') {
    window.location.assign(destination)
  }
  return destination
}

/** Human-readable version label, such as "v0.1.0". */
export function getVersionLabel(): string {
  const raw = (import.meta.env?.VITE_RELEASE_TAG ?? import.meta.env?.VITE_SYNTAX_VERSION ?? '0.1.0')
    .trim()
    .replace(/^v/i, '')
  return raw ? `v${raw}` : 'v0.1.0'
}
