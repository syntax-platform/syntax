// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmapSet.cs
//   vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmapSet.SpreadDisplay.cs
// Styled as Syntax: crisp 4:3 course cover thumbnail on the left, calm title/subtitle/status pill, and quiet
// Syntax-styled progress dots instead of rainbow bars.

import { ChevronRight } from 'lucide-react'
import { memo } from 'react'
import type { YourLesson } from '../yours'
import { HEIGHTS } from './BeatmapCarousel'
import { BeatmapSetOnlineStatusPill } from './BeatmapSetOnlineStatusPill'
import type { CourseStatus } from './OsuColour'
import { Panel, type PanelProps } from './Panel'
import { PanelSetBackground } from './PanelSetBackground'

const STATUS_TEXT_SIZE = 11

type SetPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children'> & {
  lesson: YourLesson
  status: CourseStatus
}

export const PanelBeatmapSet = memo(function PanelBeatmapSet({ lesson, status, ...panel }: SetPanelProps) {
  const { course, madeWithAi } = lesson
  return (
    <Panel
      {...panel}
      kind="course"
      height={HEIGHTS.course}
      iconWidth={panel.expanded ? 18 : 0}
      background={<div className="osu-set-chevron-background" data-on={panel.expanded || undefined} />}
      icon={
        <span className="osu-set-chevron" data-on={panel.expanded || undefined}>
          <ChevronRight strokeWidth={3} aria-hidden="true" />
        </span>
      }
    >
      <div className="osu-set-row-layout">
        <PanelSetBackground lesson={lesson} />
        <div className="osu-set-text">
          <span className="osu-set-title">{course.name}</span>
          <span className="osu-set-artist">{madeWithAi ? 'Made With AI' : course.subject ?? course.author}</span>
          <span className="osu-set-row">
            <BeatmapSetOnlineStatusPill status={status} textSize={STATUS_TEXT_SIZE} padding={{ horizontal: 6, vertical: 1 }} />
            <SpreadDisplay lesson={lesson} />
          </span>
        </div>
      </div>
    </Panel>
  )
})

const max_difficulties_before_collapsing = 12

const SpreadDisplay = memo(function SpreadDisplay({ lesson }: { lesson: YourLesson }) {
  const { site } = lesson
  const done = new Set(site.progress.completedLessonIds)
  const count = site.lessons.length
  const shown = site.lessons.slice(0, max_difficulties_before_collapsing)
  const overflow = count - shown.length
  return (
    <span className="osu-spread" aria-label={`${done.size} of ${count} lessons finished`}>
      <span className="osu-spread-flow">
        {shown.map(step => {
          const visible = done.has(step.id)
          return <span key={step.id} className="osu-spread-circle" data-visible={visible || undefined} />
        })}
        {overflow > 0 && <span className="osu-spread-overflow">+{overflow}</span>}
      </span>
    </span>
  )
})
