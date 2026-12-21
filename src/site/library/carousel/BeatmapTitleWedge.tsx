// Syntax-native course hero card for the right side of the New Library: crisp 4:3 cover thumbnail,
// status pill, title, metadata stats, primary Start/Continue + More actions right in place, and the
// active or next lesson summary bar.

import { Award, BookOpen, Check, Clock, Info, Layers, Play } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { YourLesson } from '../yours'
import { formatWhen } from './BeatmapCarousel'
import { BeatmapSetOnlineStatusPill } from './BeatmapSetOnlineStatusPill'
import type { CourseStatus } from './OsuColour'
import { StarRatingDisplay } from './StarRatingDisplay'

export interface ChosenLesson {
  index: number
  /** The lesson itself was chosen, rather than the course. */
  chosen: boolean
}

export function BeatmapTitleWedge({
  lesson,
  status,
  difficulty,
  startLabel,
  onStart,
  onDetails,
  onSeeCard,
}: {
  lesson: YourLesson
  status: CourseStatus
  difficulty: ChosenLesson
  startLabel: string
  onStart: () => void
  onDetails: () => void
  onSeeCard?: () => void
}) {
  const dark = useShownTheme() === 'dark'
  const { course, site, madeWithAi } = lesson
  const pages = site.lessons.reduce((sum, step) => sum + (step.pages?.length ?? 0), 0)
  const opened = formatWhen(course.lastOpenedAt)
  const step = site.lessons[difficulty.index]
  const count = site.lessons.length
  const stepPages = step?.pages?.length ?? 0
  const done = step ? site.progress.completedLessonIds.includes(step.id) : false
  const progressPct = Math.round((course.completedLessons / Math.max(1, count)) * 100)

  return (
    <section className="osu-title-wedge" aria-label={course.name} data-testid="carousel-wedge">
      <div className="osu-title-header">
        <div className="osu-title-cover" style={courseColorVars(course.hue)} aria-hidden="true">
          <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} still />
        </div>
        <div className="osu-title-heading">
          <BeatmapSetOnlineStatusPill status={status} textSize={11} padding={{ horizontal: 8, vertical: 2 }} />
          <h2 className="osu-title-wedge-title">{course.name}</h2>
          <p className="osu-title-wedge-artist">{madeWithAi ? 'Made With AI' : [course.subject, course.author].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      <div className="osu-title-wedge-statistics">
        <Statistic icon={<BookOpen />} label="Lessons" value={`${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`} />
        <Statistic icon={<Check />} label="Finished" value={`${course.completedLessons} Finished`} />
        {pages > 0 && <Statistic icon={<Layers />} label="Pages" value={`${pages} Pages`} />}
        <Statistic icon={<Clock />} label={opened ? 'Last Opened' : 'Added'} value={opened ?? formatWhen(course.addedAt) ?? 'New'} />
      </div>

      <div className="osu-title-actions">
        <button type="button" className="osu-start-button sx-pressable" onClick={onStart} data-testid="carousel-open">
          <Play aria-hidden="true" fill="currentColor" strokeWidth={0} />
          {startLabel}
        </button>
        {onSeeCard && (
          <button type="button" className="osu-more-button sx-pressable" onClick={onSeeCard} data-testid="carousel-card">
            <Award aria-hidden="true" />
            View Card
          </button>
        )}
        <button type="button" className="osu-more-button sx-pressable" onClick={onDetails} data-testid="carousel-details">
          <Info aria-hidden="true" />
          More
        </button>
      </div>

      {step && (
        <div className="osu-difficulty">
          <div className="osu-difficulty-top">
            <StarRatingDisplay index={difficulty.index} count={count} size="regular" finished={done} />
            <span className="osu-difficulty-name-line">
              <span className="osu-difficulty-text">{step.name}</span>
            </span>
            <span className="osu-difficulty-meta">
              {difficulty.chosen ? 'Selected' : done ? 'Finished' : 'Up Next'}
              {stepPages > 0 ? ` · ${stepPages} ${stepPages === 1 ? 'Page' : 'Pages'}` : ''}
            </span>
          </div>
          <div className="osu-difficulty-progress">
            <div className="osu-difficulty-progress-track" aria-hidden="true">
              <span className="osu-difficulty-progress-fill" style={{ '--fill': progressPct / 100 } as CSSProperties} />
            </div>
            <span className="osu-difficulty-progress-label">
              {course.completedLessons} of {count} finished ({progressPct}%)
            </span>
          </div>
        </div>
      )}
    </section>
  )
}

function Statistic({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <span className="osu-statistic" title={label}>
      <span className="osu-statistic-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="osu-statistic-value">
        <span className="sx-sr-only">{label}: </span>
        {value}
      </span>
    </span>
  )
}
