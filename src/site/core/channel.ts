import { logInfo, logWarn } from './log'

export type SyntaxChannel = 'stable' | 'beta' | 'dev' | 'local'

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
