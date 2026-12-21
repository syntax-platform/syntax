import { logInfo, logWarn } from './log'

export type SyntaxChannel = 'stable' | 'beta' | 'dev' | 'local'
export type PreferredChannel = 'stable' | 'beta'

export const PREFERRED_CHANNEL_KEY = 'syntax.channel.preferred.v1'
export const STABLE_APP_ORIGIN = 'https://app.syntax1.one'
export const BETA_APP_ORIGIN = 'https://beta.syntax1.one'
const STABLE_APP_HOSTNAME = 'app.syntax1.one'

export interface ChannelResolution {
  channel: SyntaxChannel
  source: 'env' | 'hostname' | 'pathname' | 'default'
  rawEnv?: string
  hostname?: string
}

const VALID_CHANNELS = new Set<SyntaxChannel>(['stable', 'beta', 'dev', 'local'])
const IPV4_PRIVATE_10 = /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/
const IPV4_PRIVATE_172 = /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/
const IPV4_PRIVATE_192 = /^192\.168\.\d{1,3}\.\d{1,3}$/
const IPV4_CGNAT_100 = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/

function isValidChannel(value: string): value is SyntaxChannel {
  return VALID_CHANNELS.has(value as SyntaxChannel)
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    IPV4_PRIVATE_10.test(host) ||
    IPV4_PRIVATE_172.test(host) ||
    IPV4_PRIVATE_192.test(host) ||
    IPV4_CGNAT_100.test(host)
  )
}

export function resolveChannel(input?: {
  envChannel?: string
  hostname?: string
  pathname?: string
}): ChannelResolution {
  const rawEnv = (
    input && 'envChannel' in input
      ? (input.envChannel ?? '')
      : (import.meta.env.VITE_SYNTAX_CHANNEL ?? '')
  ).trim()

  if (rawEnv) {
    const normalized = rawEnv.toLowerCase()
    if (isValidChannel(normalized)) {
      return { channel: normalized, source: 'env', rawEnv }
    }
    logWarn(
      'channel',
      'channel.unknown_env',
      `Ignored unknown VITE_SYNTAX_CHANNEL value "${rawEnv}". Falling back to host detection.`,
      { rawEnv },
    )
  }

  const hostname = (
    input && 'hostname' in input
      ? (input.hostname ?? '')
      : typeof window !== 'undefined'
        ? window.location.hostname
        : ''
  ).toLowerCase()

  const pathname = (
    input && 'pathname' in input
      ? (input.pathname ?? '')
      : typeof window !== 'undefined'
        ? window.location.pathname
        : ''
  ).toLowerCase()

  if (hostname) {
    if (isLocalHost(hostname)) {
      return { channel: 'local', source: 'hostname', hostname }
    }
    if (hostname.startsWith('dev.') || hostname.includes('-dev.')) {
      return { channel: 'dev', source: 'hostname', hostname }
    }
    if (hostname.startsWith('beta.') || hostname.includes('-beta.')) {
      return { channel: 'beta', source: 'hostname', hostname }
    }
  }

  if (
    pathname === '/dev' ||
    pathname.startsWith('/dev/') ||
    pathname === '/syntax-dev' ||
    pathname.startsWith('/syntax-dev/')
  ) {
    return { channel: 'dev', source: 'pathname', hostname }
  }

  if (
    pathname === '/beta' ||
    pathname.startsWith('/beta/') ||
    pathname === '/syntax-beta' ||
    pathname.startsWith('/syntax-beta/')
  ) {
    return { channel: 'beta', source: 'pathname', hostname }
  }

  return { channel: 'stable', source: 'default', hostname }
}

export function getChannel(): SyntaxChannel {
  return resolveChannel().channel
}

export function getChannelLabel(channel: SyntaxChannel): 'Dev' | 'Beta' | null {
  if (channel === 'dev' || channel === 'local') return 'Dev'
  if (channel === 'beta') return 'Beta'
  return null
}

let startupLogged = false

export function logChannelStartup(): ChannelResolution {
  const resolution = resolveChannel()
  if (!startupLogged) {
    startupLogged = true
    logInfo('channel', 'channel.resolved', `Syntax started on ${resolution.channel} channel.`, {
      channel: resolution.channel,
      source: resolution.source,
      ...(resolution.hostname ? { hostname: resolution.hostname } : {}),
    })
  }
  return resolution
}

export function resetChannelLogForTest(): void {
  startupLogged = false
}

export function getPreferredChannel(): PreferredChannel {
  if (typeof window === 'undefined') return 'stable'
  try {
    return window.localStorage.getItem(PREFERRED_CHANNEL_KEY) === 'beta' ? 'beta' : 'stable'
  } catch {
    return 'stable'
  }
}

export function setPreferredChannel(channel: PreferredChannel): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (channel === 'beta') {
      window.localStorage.setItem(PREFERRED_CHANNEL_KEY, 'beta')
    } else {
      window.localStorage.removeItem(PREFERRED_CHANNEL_KEY)
    }
    return true
  } catch {
    return false
  }
}

export function buildChannelUrl(
  target: PreferredChannel,
  current?: { pathname: string; search: string; hash: string },
  options?: { forceStableParam?: boolean; preservePath?: boolean },
): string {
  const origin = target === 'beta' ? BETA_APP_ORIGIN : STABLE_APP_ORIGIN
  const preservePath = options?.preservePath ?? true
  const pathname = preservePath ? (current?.pathname || '/') : '/'
  const params = new URLSearchParams(preservePath ? (current?.search || '') : '')
  params.delete('channel')
  if (target === 'stable' && options?.forceStableParam) {
    params.set('channel', 'stable')
  }
  const search = params.toString()
  const hash = preservePath ? (current?.hash || '') : ''
  return `${origin}${pathname}${search ? `?${search}` : ''}${hash}`
}

export type StartupRedirectResult =
  | { action: 'redirect'; url: string }
  | { action: 'cleared-param' }
  | { action: 'none' }

export function handleChannelStartupRedirect(input?: {
  location?: Pick<Location, 'hostname' | 'pathname' | 'search' | 'hash' | 'replace'>
  history?: Pick<History, 'replaceState'>
}): StartupRedirectResult {
  if (typeof window === 'undefined' && !input?.location) return { action: 'none' }
  const loc = input?.location ?? window.location
  const hist = input?.history ?? (typeof window !== 'undefined' ? window.history : undefined)

  const params = new URLSearchParams(loc.search)
  if (params.get('channel') === 'stable') {
    setPreferredChannel('stable')
    params.delete('channel')
    const nextSearch = params.toString()
    const cleanRelative = `${loc.pathname || '/'}${nextSearch ? `?${nextSearch}` : ''}${loc.hash || ''}`
    try {
      hist?.replaceState(null, '', cleanRelative)
    } catch {
      // History replacement may be restricted in sandboxed frames.
    }
    logInfo('channel', 'channel.stable_param_cleared', 'Cleared Beta preference from ?channel=stable.')
    return { action: 'cleared-param' }
  }

  if (loc.hostname.toLowerCase() === STABLE_APP_HOSTNAME && getPreferredChannel() === 'beta') {
    const url = buildChannelUrl('beta', {
      pathname: loc.pathname,
      search: loc.search,
      hash: loc.hash,
    })
    logInfo('channel', 'channel.auto_redirect_beta', 'Redirecting to Beta channel.', { url })
    loc.replace(url)
    return { action: 'redirect', url }
  }

  return { action: 'none' }
}

export function switchChannel(
  target: PreferredChannel,
  options?: {
    fromError?: boolean
    navigate?: (url: string) => void
  },
): string {
  setPreferredChannel(target)
  const current =
    typeof window !== 'undefined'
      ? {
          pathname: window.location.pathname,
          search: window.location.search,
          hash: window.location.hash,
        }
      : { pathname: '/', search: '', hash: '' }
  const url = buildChannelUrl(target, current, {
    forceStableParam: target === 'stable',
    preservePath: !options?.fromError,
  })
  logInfo('channel', 'channel.switched', `Switching to ${target} channel.`, {
    target,
    fromError: Boolean(options?.fromError),
    url,
  })
  if (options?.navigate) {
    options.navigate(url)
  } else if (typeof window !== 'undefined') {
    window.location.assign(url)
  }
  return url
}
