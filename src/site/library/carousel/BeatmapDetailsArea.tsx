// Details area wrapper on the right side of the New Library.

import type { ReactNode } from 'react'

export function BeatmapDetailsArea({ children }: { children: ReactNode }) {
  return (
    <div className="osu-details-area">
      <div className="osu-details-content">{children}</div>
    </div>
  )
}
