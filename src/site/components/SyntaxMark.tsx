import { getChannel, getChannelLabel, type SyntaxChannel } from '../core/channel'

export interface SyntaxMarkProps {
  channel?: SyntaxChannel
  targetPath?: string
  onNavigate: (path: string) => void
  compact?: boolean
  /** Shown in place of the channel in an area of its own, such as "Create". */
  label?: string
}

/** The short commit of this build ('' when unknown), shown on the channel mark. */
export function getBuildCommit(): string {
  const commit = (import.meta.env?.VITE_SYNTAX_COMMIT ?? '').trim()
  return commit === 'unknown' ? '' : commit
}

export function SyntaxMark({
  channel,
  targetPath = '/',
  onNavigate,
  compact = false,
  label,
}: SyntaxMarkProps) {
  const activeChannel = channel ?? getChannel()
  const channelLabel = label ?? getChannelLabel(activeChannel)
  const destinationName = targetPath === '/library' ? 'Library' : 'Home'
  const commit = channelLabel && !label ? getBuildCommit() : ''
  const spokenLabel = channelLabel
    ? `Syntax ${channelLabel} ${destinationName}`
    : `Syntax ${destinationName}`

  return (
    <a
      href={`#${targetPath}`}
      className={compact ? 'sx-mark sx-mark-compact sx-pressable' : 'sx-mark sx-pressable'}
      aria-label={spokenLabel}
      title={commit ? `Syntax ${channelLabel}, build ${commit}` : undefined}
      data-channel={activeChannel}
      data-testid="syntax-mark"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(targetPath)
      }}
    >
      <span className="sx-mark-word">Syntax</span>
      {channelLabel && (
        <span
          className="sx-mark-channel sx-mark-rainbow"
          data-testid="channel-badge"
          data-build={commit || undefined}
        >
          {channelLabel}
        </span>
      )}
    </a>
  )
}
