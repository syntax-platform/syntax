import { channelOf, type SyntaxChannel } from './channelRule'
import { devSetup } from './dev/devSetup'
import { logInfo, logWarn } from './log'
import { PARTS, type PartId } from './choices'

export type { SyntaxChannel }

export function getChannel(): SyntaxChannel {
  return channelOf(import.meta.env.VITE_SYNTAX_CHANNEL ?? '', typeof window === 'undefined' ? '' : window.location.hostname)
}

/** Whether this version of Syntax has a part that not every version has (choices.ts). */
export function hasPart(id: PartId, channel: SyntaxChannel = getChannel()): boolean {
  const on: readonly SyntaxChannel[] = PARTS[id].on
  return (devSetup()?.chosen[id] as boolean | undefined) ?? on.includes(channel === 'local' ? 'dev' : channel)
}

export function getChannelLabel(channel: SyntaxChannel): 'Dev' | 'Alpha' | 'Beta' | null {
  if (channel === 'dev' || channel === 'local') return 'Dev'
  if (channel === 'alpha') return 'Alpha'
  if (channel === 'beta') return 'Beta'
  return null
}

let startupLogged = false

export function logChannelStartup(): void {
  if (startupLogged) return
  startupLogged = true
  const channel = getChannel()
  const setting = (import.meta.env.VITE_SYNTAX_CHANNEL ?? '').trim()
  if (setting && setting.toLowerCase() !== channel) {
    logWarn('channel', 'channel.unknown_env', `This build names a channel Syntax does not have: "${setting}".`, { setting })
  }
  logInfo('channel', 'channel.resolved', `Syntax started on ${channel} channel.`, { channel })
}

export function resetChannelLogForTest(): void {
  startupLogged = false
}
