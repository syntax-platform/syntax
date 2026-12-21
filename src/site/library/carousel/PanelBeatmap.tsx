// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmap.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). Styled as Syntax: calm neutral row with a crisp finished check or accent indicator instead of
// full-colour rainbow strips.

import { Check, Play } from 'lucide-react'
import { memo } from 'react'
import type { YourLesson } from '../yours'
import { HEIGHTS } from './BeatmapCarousel'
import { Panel, type PanelProps } from './Panel'
import { StarRatingDisplay } from './StarRatingDisplay'

type LessonPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children'> & {
  lesson: YourLesson
  lessonIndex: number
}

export const PanelBeatmap = memo(function PanelBeatmap({ lesson, lessonIndex, ...panel }: LessonPanelProps) {
  const step = lesson.site.lessons[lessonIndex]!
  const count = lesson.site.lessons.length
  const finished = lesson.site.progress.completedLessonIds.includes(step.id)
  const pages = step.pages?.length ?? 0
  return (
    <Panel
      {...panel}
      kind="lesson"
      height={HEIGHTS.lesson}
      iconWidth={16}
      background={<div className="osu-beatmap-border" data-finished={finished || undefined} data-selected={panel.selected || undefined} />}
      icon={
        <span className="osu-beatmap-icon" data-finished={finished || undefined} data-selected={panel.selected || undefined}>
          {finished ? <Check strokeWidth={3} aria-label="Finished" /> : <Play strokeWidth={0} fill="currentColor" aria-hidden="true" />}
        </span>
      }
    >
      <div className="osu-beatmap-text">
        <span className="osu-beatmap-row">
          <span className="osu-beatmap-difficulty">{step.name}</span>
          {pages > 0 && <span className="osu-beatmap-author">{pages === 1 ? '1 Page' : `${pages} Pages`}</span>}
        </span>
        <span className="osu-beatmap-row">
          <StarRatingDisplay index={lessonIndex} count={count} size="small" finished={finished} />
        </span>
      </div>
    </Panel>
  )
})
