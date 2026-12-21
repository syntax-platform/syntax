// Converted from vendor/osu/osu/osu.Game/Beatmaps/Drawables/BeatmapSetOnlineStatusPill.cs (MIT, Copyright (c) ppy Pty
// Ltd; see ./LICENCE). Where a course stands takes the place of a beatmap's online status.

import type { CSSProperties } from 'react'
import { colourProvider, forCourseStatus, STATUS_LABEL, type CourseStatus } from './OsuColour'

export function BeatmapSetOnlineStatusPill({ status, textSize, padding }: { status: CourseStatus; textSize: number; padding: { horizontal: number; vertical: number } }) {
  const graveyard = status === 'not-started'
  return (
    <span
      className="osu-status-pill"
      style={
        {
          '--pill-colour': forCourseStatus(status),
          '--pill-text': graveyard ? colourProvider.Background1 : colourProvider.Background3,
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
