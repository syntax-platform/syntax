// Trial. A lesson's object, or the course card with the course's object on it.
import type { Stop } from './model'

export function Art({ stop, className = '', open }: { stop: Stop; className?: string; open?: boolean }) {
  const mark = open ? 'object' : undefined
  if (stop.kind === 'lesson') return <img className={`cj-art ${className}`} src={stop.art} alt="" draggable={false} data-open={mark} />
  return (
    <span className={`cj-art ${className}`} data-open={mark}>
      <span className="cj-card"><img src={stop.art} alt="" draggable={false} /></span>
    </span>
  )
}
