// Syntax-styled status badge for the carousel and details card, driven by data-status tokens in CSS.

import type { CSSProperties } from 'react'
import { STATUS_LABEL, type CourseStatus } from './OsuColour'

export function BeatmapSetOnlineStatusPill({
  status,
  textSize,
  padding,
}: {
  status: CourseStatus
  textSize: number
  padding: { horizontal: number; vertical: number }
}) {
  return (
    <span
      className="osu-status-pill"
      data-status={status}
      style={
        {
          '--pill-size': textSize,
          '--pill-h': padding.horizontal,
          '--pill-v': padding.vertical,
        } as CSSProperties
      }
    >
      {STATUS_LABEL[status]}
    </span>
  )
}
