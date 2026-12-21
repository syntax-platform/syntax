// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmapSet.cs
//   vendor/osu/osu/osu.Game/Screens/Select/PanelBeatmapSet.SpreadDisplay.cs
// A course is the beatmap set: its name is the title, its subject or maker the artist, where it stands the status
// pill, and its lessons the spread, one mark per lesson in its star colour. Finished lessons are drawn as visible
// beatmaps, the rest as hidden ones. There is no update button.

import { ChevronRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { YourLesson } from '../yours'
import { HEIGHTS } from './BeatmapCarousel'
import { BeatmapSetOnlineStatusPill } from './BeatmapSetOnlineStatusPill'
import { forStarDifficulty, starsForLesson, type CourseStatus } from './OsuColour'
import { Panel, type PanelProps } from './Panel'
import { PanelSetBackground } from './PanelSetBackground'

/** Caption2's size: the pill on a set panel. */
const STATUS_TEXT_SIZE = 12


type SetPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children'> & {
  lesson: YourLesson
  status: CourseStatus
}

export function PanelBeatmapSet({ lesson, status, ...panel }: SetPanelProps) {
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
          <ChevronRight strokeWidth={4} aria-hidden="true" />
        </span>
      }
    >
      <PanelSetBackground lesson={lesson} />
      <div className="osu-set-text">
        <span className="osu-set-title">{course.name}</span>
        <span className="osu-set-artist">{madeWithAi ? 'Made With AI' : course.subject ?? course.author}</span>
        <span className="osu-set-row">
          <BeatmapSetOnlineStatusPill status={status} textSize={STATUS_TEXT_SIZE} padding={{ horizontal: 4, vertical: 0.5 }} />
          <SpreadDisplay lesson={lesson} />
        </span>
      </div>
    </Panel>
  )
}

const max_difficulties_before_collapsing = 12

function SpreadDisplay({ lesson }: { lesson: YourLesson }) {
  const { site } = lesson
  const done = new Set(site.progress.completedLessonIds)
  const count = site.lessons.length
  const shown = site.lessons.slice(0, max_difficulties_before_collapsing)
  const overflow = count - shown.length
  return (
    <span className="osu-spread" aria-label={`${done.size} of ${count} lessons finished`}>
      <span className="osu-spread-flow">
        {shown.map((step, index) => {
          const visible = done.has(step.id)
          return (
            <span
              key={step.id}
              className="osu-spread-circle"
              data-visible={visible || undefined}
              style={{ background: forStarDifficulty(starsForLesson(index, count)) } as CSSProperties}
            />
          )
        })}
        {overflow > 0 && <span className="osu-spread-overflow">{overflow}</span>}
      </span>
    </span>
  )
}
