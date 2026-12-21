// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmap.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). A lesson is the beatmap: its name is the difficulty name, its pages stand where the mapper is credited,
// and its number takes the star rating's place. The ruleset icon becomes a tick once the lesson is finished, and a
// play sign before. The local rank and the triangles are left out.

import { Check, Play } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { YourLesson } from '../yours'
import { HEIGHTS } from './BeatmapCarousel'
import { forStarDifficulty, starsForLesson } from './OsuColour'
import { Panel, type PanelProps } from './Panel'
import { StarRatingDisplay } from './StarRatingDisplay'

type LessonPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children' | 'accentColour'> & {
  lesson: YourLesson
  lessonIndex: number
}

export function PanelBeatmap({ lesson, lessonIndex, ...panel }: LessonPanelProps) {
  const step = lesson.site.lessons[lessonIndex]!
  const count = lesson.site.lessons.length
  const finished = lesson.site.progress.completedLessonIds.includes(step.id)
  const pages = step.pages?.length ?? 0
  const colour = forStarDifficulty(starsForLesson(lessonIndex, count))
  return (
    <Panel
      {...panel}
      kind="lesson"
      height={HEIGHTS.lesson}
      // ConstrainedIconContainer: 9 wide, margins 2.5 and 1.5.
      iconWidth={13}
      accentColour={colour}
      background={<div className="osu-beatmap-border" style={{ background: colour }} />}
      icon={<span className="osu-beatmap-icon">{finished ? <Check strokeWidth={4} aria-label="Finished" /> : <Play strokeWidth={0} fill="currentColor" aria-hidden="true" />}</span>}
    >
      <div className="osu-beatmap-background" style={{ '--difficulty': colour } as CSSProperties} aria-hidden="true" />
      <div className="osu-beatmap-text">
        <span className="osu-beatmap-row">
          <span className="osu-beatmap-difficulty">{step.name}</span>
          {pages > 0 && <span className="osu-beatmap-author">{pages === 1 ? '1 Page' : `${pages} Pages`}</span>}
        </span>
        <span className="osu-beatmap-row">
          <StarRatingDisplay index={lessonIndex} count={count} size="small" />
        </span>
      </div>
    </Panel>
  )
}
