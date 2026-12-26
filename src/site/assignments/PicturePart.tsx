import type { CSSProperties } from 'react'
import type { Part } from './model'

/** A picture, or only what is framed in it. `high` is the most room it may take downwards. */
export function PicturePart({ address, part, high }: { address: string; part?: Part | null; high?: number }) {
  if (!part) return <img src={address} alt="The question" />
  const { x, y, w, h, wide, high: tall } = part
  // Never drawn larger than it was taken, where it would only blur.
  const width = Math.min(w, high ? (high * w) / h : w)
  return (
    <span className="sx-asg-part" style={{ aspectRatio: `${w} / ${h}`, '--most': `${width}px` } as CSSProperties}>
      <img src={address} alt="The question" style={{ width: `${(wide / w) * 100}%`, transform: `translate(${(-x / wide) * 100}%, ${(-y / tall) * 100}%)` }} />
    </span>
  )
}
