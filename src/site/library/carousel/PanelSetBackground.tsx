// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelSetBackground.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). The course's own picture stands in for the beatmap's panel background, drawn once and kept still.

import { memo } from 'react'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { YourLesson } from '../yours'

export const PanelSetBackground = memo(function PanelSetBackground({ lesson }: { lesson: YourLesson }) {
  const { course } = lesson
  return (
    <div className="osu-set-background" aria-hidden="true">
      {/* Background3 to Background4, behind the picture while it loads. */}
      <div className="osu-set-background-base" />
      <div className="osu-set-background-sprite">
        <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark still />
      </div>
      {/* Sheared (0.8, 0), so the shade runs diagonally at about 40 degrees. */}
      <div className="osu-set-background-shade">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}, (prev, next) =>
  prev.lesson.course.id === next.lesson.course.id &&
  prev.lesson.course.art === next.lesson.course.art &&
  prev.lesson.course.hue === next.lesson.course.hue,
)
