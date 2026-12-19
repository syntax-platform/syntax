import { markOf } from './names'
import './aiMark.css'

export interface AiMarkProps {
  name: string
  size?: number
  /** Adds the live dot: this AI is working now. */
  live?: boolean
}

/** One AI as a small round picture: its own mark when we know it, else the first letter of its name. */
export function AiMark({ name, size = 40, live = false }: AiMarkProps) {
  const mark = markOf(name)
  return (
    <span className="sx-ai-mark" data-live={live || undefined} style={{ width: size, height: size }} aria-hidden="true">
      {mark ? <img src={mark} alt="" draggable={false} /> : <span className="sx-ai-mark-letter">{name.trim().charAt(0).toUpperCase() || 'A'}</span>}
    </span>
  )
}
