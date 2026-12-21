// Syntax course cover thumbnail for a carousel panel: shown at its true 4:3 proportion inside its course hue,
// never stretched or blurred across the panel.

import { memo } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { YourLesson } from '../yours'

export const PanelSetBackground = memo(function PanelSetBackground({ lesson }: { lesson: YourLesson }) {
  const dark = useShownTheme() === 'dark'
  const { course } = lesson
  return (
    <div className="osu-set-thumb" style={courseColorVars(course.hue)} aria-hidden="true">
      <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} still />
    </div>
  )
})
