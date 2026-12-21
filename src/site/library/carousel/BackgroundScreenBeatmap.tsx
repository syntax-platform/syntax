// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Backgrounds/BackgroundScreenBeatmap.cs (crossfade on selection change)
//   vendor/osu/osu/osu.Game/Graphics/Containers/UserDimContainer.cs (heavy dim so the stage stays calm)
// Styled for Syntax: follows light and dark mode, heavily dimmed into --sx-bg so the chosen course adds only a
// quiet whisper of atmosphere rather than glare. Never calls setState during render.

import { useEffect, useState } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { YourLesson } from '../yours'

export function BackgroundScreenBeatmap({ lesson }: { lesson: YourLesson | null }) {
  const dark = useShownTheme() === 'dark'
  const id = lesson?.course.id ?? null
  const [layers, setLayers] = useState<YourLesson[]>(() => (lesson ? [lesson] : []))

  useEffect(() => {
    if (!lesson) return
    setLayers(current => {
      if (current.at(-1)?.course.id === lesson.course.id) return current
      return [...current.filter(layer => layer.course.id !== lesson.course.id).slice(-1), lesson]
    })
  }, [lesson])

  return (
    <div className="osu-background" aria-hidden="true">
      {layers.map(layer => {
        const current = layer.course.id === id
        return (
          <div
            key={layer.course.id}
            className="osu-background-layer"
            data-current={current || undefined}
            onAnimationEnd={event => {
              if (!current && event.animationName === 'osu-background-out') {
                setLayers(all => all.filter(entry => entry.course.id !== layer.course.id))
              }
            }}
          >
            <PixelSceneCanvas scene={sceneForLesson(layer.course.id, layer.course.art)} hue={layer.course.hue} dark={dark} still />
          </div>
        )
      })}
      <div className="osu-background-dim" />
    </div>
  )
}
