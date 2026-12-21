// Converted from vendor/osu/osu/osu.Game/Beatmaps/Drawables/StarRatingDisplay.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). A lesson's number takes the place of the star rating; its colour is the star colour for its place in the
// course (OsuColour.starsForLesson).

import type { CSSProperties } from 'react'
import { forStarDifficulty, forStarDifficultyText, starsForLesson } from './OsuColour'

export function StarRatingDisplay({ index, count, size }: { index: number; count: number; size: 'small' | 'regular' }) {
  const stars = starsForLesson(index, count)
  return (
    <span
      className="osu-star-rating"
      data-size={size}
      style={{ '--star-colour': forStarDifficulty(stars), '--star-text': forStarDifficultyText(stars) } as CSSProperties}
      aria-label={`Lesson ${index + 1} of ${count}`}
    >
      <span className="osu-star-rating-label" aria-hidden="true">Lesson</span>
      <span className="osu-star-rating-text" aria-hidden="true">{index + 1}</span>
    </span>
  )
}
