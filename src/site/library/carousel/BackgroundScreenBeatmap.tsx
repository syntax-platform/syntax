// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Backgrounds/BackgroundScreenBeatmap.cs (a new background fades in from zero in
//   500 ms, OutQuint, while the old one fades out in 250)
//   vendor/osu/osu/osu.Game/Graphics/Containers/UserDimContainer.cs (the dim)
//   vendor/osu/osu/osu.Game/Screens/Select/SongSelect.cs (updateBackgroundDim: dim 0.1, blur 20)
// The chosen course's picture fills the screen, softened, behind everything. It is drawn once and kept still.

import { useState } from 'react'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { YourLesson } from '../yours'

export function BackgroundScreenBeatmap({ lesson }: { lesson: YourLesson | null }) {
  const id = lesson?.course.id ?? null
  // The backgrounds on screen: the newest last. One that has faded out is dropped when its fade ends.
  const [layers, setLayers] = useState<YourLesson[]>(() => (lesson ? [lesson] : []))
  if (lesson && layers.at(-1)?.course.id !== id) setLayers([...layers.filter(layer => layer.course.id !== id).slice(-1), lesson])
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
              if (!current && event.animationName === 'osu-background-out') setLayers(all => all.filter(entry => entry !== layer))
            }}
          >
            <PixelSceneCanvas scene={sceneForLesson(layer.course.id, layer.course.art)} hue={layer.course.hue} dark still />
          </div>
        )
      })}
      <div className="osu-background-dim" />
    </div>
  )
}
