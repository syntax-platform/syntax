import { getChannel, getChannelLabel, type SyntaxChannel } from '../channel'

export interface SyntaxMarkProps {
  channel?: SyntaxChannel
  targetPath?: string
  onNavigate: (path: string) => void
  compact?: boolean
}

export function SyntaxMark({
  channel,
  targetPath = '/',
  onNavigate,
  compact = false,
}: SyntaxMarkProps) {
  const activeChannel = channel ?? getChannel()
  const channelLabel = getChannelLabel(activeChannel)
  const destinationName = targetPath === '/library' ? 'Library' : 'Home'
  const spokenLabel = channelLabel
    ? `Syntax ${channelLabel} ${destinationName}`
    : `Syntax ${destinationName}`

  return (
    <a
      href={`#${targetPath}`}
      className={compact ? 'sx-mark sx-mark-compact sx-pressable' : 'sx-mark sx-pressable'}
      aria-label={spokenLabel}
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
        <span className="sx-mark-channel sx-mark-rainbow" data-testid="channel-badge">
          {channelLabel}
        </span>
      )}
    </a>
  )
}
