import { useEffect, useRef } from 'react'
import { getChannel, getChannelLabel, type SyntaxChannel } from '../core/channel'
import './syntaxMark.css'

export interface SyntaxMarkProps {
  channel?: SyntaxChannel
  targetPath?: string
  onNavigate: (path: string) => void
  compact?: boolean
  /** Shown in place of the channel in an area of its own, such as "Create". */
  label?: string
}

/**
 * How much of the mark there is room for, written on it as data-room, with the state before it as data-from (frame.css
 * moves the words). Both words when they fit; else only the second, the rainbow word; else nothing. The mark always
 * asks for the room of both words, so it can grow back. It reads sizes only when one changes: the room the bar gives
 * the mark, or a word's own width when the font arrives.
 */
function useMarkRoom() {
  const ref = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const mark = ref.current
    const word = mark?.querySelector<HTMLElement>('.sx-mark-word')
    if (!mark || !word || typeof ResizeObserver === 'undefined') return
    const second = mark.querySelector<HTMLElement>('.sx-mark-channel')
    // Read once while both words stand in a row; later "Syntax" may be out of the row.
    const gap = second ? second.offsetLeft - word.offsetLeft - word.offsetWidth : 0
    const fit = () => {
      const style = getComputedStyle(mark)
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
      const all = word.offsetWidth + (second ? gap + second.offsetWidth : 0)
      mark.style.flexBasis = `${all + padding}px`
      mark.style.setProperty('--mark-shift', `${word.offsetWidth + gap}px`)
      const room = mark.clientWidth - padding
      const next = room >= all - 0.5 ? 'all' : second && room >= second.offsetWidth - 0.5 ? 'second' : 'none'
      if (mark.dataset.room === next) return
      if (mark.dataset.room) mark.dataset.from = mark.dataset.room
      mark.dataset.room = next
    }
    const observer = new ResizeObserver(fit)
    for (const element of [mark, word, second]) if (element) observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return ref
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
  const ref = useMarkRoom()
  const activeChannel = channel ?? getChannel()
  const channelLabel = label ?? getChannelLabel(activeChannel)
  const destinationName = targetPath === '/library' ? 'Library' : 'Home'
  const commit = channelLabel && !label ? getBuildCommit() : ''
  const spokenLabel = channelLabel
    ? `Syntax ${channelLabel} ${destinationName}`
    : `Syntax ${destinationName}`

  return (
    <a
      ref={ref}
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
