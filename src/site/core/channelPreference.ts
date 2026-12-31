import { labelOf } from '../whatsNew/banner/choose'
import { signedInLink } from './auth/sessionToken'
import { logInfo } from './log'
import { readText, writeText } from './storage/device'
import { CHANNEL_PREFERENCE_KEY } from './storage/saved'

export type PreferredChannel = 'stable' | 'beta'

export { CHANNEL_PREFERENCE_KEY }
const CHANNEL_COOKIE_NAME = 'syntax_channel'

const DEFAULT_STABLE_ORIGIN = 'https://app.syntax1.one'
const DEFAULT_BETA_ORIGIN = 'https://beta.syntax1.one'
const DEFAULT_ALPHA_ORIGIN = 'https://syntax-alpha.pages.dev'
const COOKIE_MAX_AGE_SECONDS = 31_536_000

function configuredOrigin(envValue: string | undefined, fallback: string): string {
  const cleaned = (envValue ?? '').trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(cleaned) ? cleaned : fallback
}

function rootCookieDomain(hostname: string): string | null {
  const host = hostname.toLowerCase()
  if (host.startsWith('app.') && host.indexOf('.', 4) > 0) return `.${host.slice(4)}`
  if (host.startsWith('beta.') && host.indexOf('.', 5) > 0) return `.${host.slice(5)}`
  if (host.startsWith('alpha.') && host.indexOf('.', 6) > 0) return `.${host.slice(6)}`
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

/** Reads the learner's saved release channel preference (`beta` or `stable`). */
export function readChannelPreference(): PreferredChannel {
  const stored = readText(CHANNEL_PREFERENCE_KEY)
  if (stored === 'beta' || stored === 'stable') return stored
  return readCookiePreference() ?? 'stable'
}

/** Persists the learner's channel preference in localStorage and the shared parent-domain cookie. */
export function writeChannelPreference(
  next: PreferredChannel,
  locationLike?: { hostname: string; protocol: string },
): void {
  // When storage is blocked the cookie and the address still carry the switch.
  writeText(CHANNEL_PREFERENCE_KEY, next)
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
      } else if (host.startsWith('alpha.') && host.indexOf('.', 6) > 0) {
        baseOrigin = `${url.protocol}//${target === 'beta' ? 'beta' : 'app'}.${host.slice(6)}${port}`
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

/**
 * Opens Alpha. It is never saved as the channel to open next time, so an Alpha that does not start keeps nobody out of
 * Syntax. It has a server and courses of its own, so it opens on its home page. The sign-in goes along: without it the
 * courses that were just copied are there and nobody sees them.
 */
export function openAlpha(navigate: (url: string) => void = url => window.location.assign(url)): void {
  const destination = `${configuredOrigin(import.meta.env?.VITE_SYNTAX_ALPHA_ORIGIN, DEFAULT_ALPHA_ORIGIN)}/`
  logInfo('channel', 'channel.alpha_opened', 'Opened Alpha.', { destination })
  navigate(signedInLink(destination))
}

/** Back from Alpha to the address the learner had before. */
export function leaveAlpha(navigate: (url: string) => void = url => window.location.assign(url)): void {
  const destination = channelTargetUrl(readChannelPreference(), { keepPage: false })
  logInfo('channel', 'channel.alpha_left', 'Left Alpha.', { destination })
  navigate(destination)
}

/** This build's version tag, such as "v1.0.0-beta.26": what its banner in What's New is made from. */
export function getVersionTag(): string {
  const raw = (import.meta.env?.VITE_RELEASE_TAG ?? import.meta.env?.VITE_SYNTAX_VERSION ?? '0.1.0')
    .trim()
    .replace(/^v/i, '')
  return `v${raw || '0.1.0'}`
}

/** The version as it is written everywhere, such as "v1.0.0 Beta 26". */
export const getVersionLabel = (): string => labelOf({ id: '', version: getVersionTag() })
