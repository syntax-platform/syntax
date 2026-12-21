// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapTitleWedge.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapTitleWedge.Statistic.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapTitleWedge.DifficultyDisplay.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapTitleWedge.DifficultyStatisticsDisplay.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapTitleWedge.StatisticDifficulty.cs
// Mirrored onto the right of the screen. The chosen course is the beatmap set; the chosen lesson, or the course's next
// one, is the beatmap. Play count, favourites, length and BPM become lessons, lessons finished, pages, and when the
// course was last opened. The marquee is left out: a long name is cut short with an ellipsis instead.

import { BookOpen, Check, Clock, Layers } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { lessonToFinishFirst } from '../../course/courseReading'
import type { YourLesson } from '../yours'
import { formatWhen } from './BeatmapCarousel'
import { BeatmapSetOnlineStatusPill } from './BeatmapSetOnlineStatusPill'
import type { CourseStatus } from './OsuColour'
import { StarRatingDisplay } from './StarRatingDisplay'
import { WedgeBackground } from './WedgeBackground'


export interface ChosenLesson {
  index: number
  /** The lesson itself was chosen, rather than the course. */
  chosen: boolean
}

export function BeatmapTitleWedge({ lesson, status, difficulty }: { lesson: YourLesson; status: CourseStatus; difficulty: ChosenLesson }) {
  const { course, site, madeWithAi } = lesson
  const pages = site.lessons.reduce((sum, step) => sum + (step.pages?.length ?? 0), 0)
  const opened = formatWhen(course.lastOpenedAt)
  return (
    <section className="osu-title-wedge" aria-label={course.name} data-testid="carousel-wedge">
      <WedgeBackground />
      <div className="osu-title-wedge-flow osu-unshear">
        <BeatmapSetOnlineStatusPill status={status} textSize={14} padding={{ horizontal: 6, vertical: 1 }} />
        <h2 className="osu-title-wedge-title">{course.name}</h2>
        <p className="osu-title-wedge-artist">{madeWithAi ? 'Made With AI' : [course.subject, course.author].filter(Boolean).join(' · ')}</p>
        <div className="osu-title-wedge-statistics">
          <Statistic background icon={<BookOpen />} label="Lessons" value={`${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`} />
          <Statistic icon={<Check />} label="Finished" value={`${course.completedLessons} Finished`} />
          {pages > 0 && <Statistic icon={<Layers />} label="Pages" value={`${pages} Pages`} />}
          <Statistic icon={<Clock />} label={opened ? 'Last Opened' : 'Added'} value={opened ?? formatWhen(course.addedAt) ?? 'New'} />
        </div>
      </div>
      <DifficultyDisplay lesson={lesson} difficulty={difficulty} />
    </section>
  )
}

/** BeatmapTitleWedge.Statistic: an icon and a value, sheared, the first on a dark background reaching the edge. */
function Statistic({ icon, label, value, background = false }: { icon: ReactNode; label: string; value: string; background?: boolean }) {
  return (
    <span className="osu-statistic" data-background={background || undefined} title={label}>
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

function DifficultyDisplay({ lesson, difficulty }: { lesson: YourLesson; difficulty: ChosenLesson }) {
  const { site, course } = lesson
  const step = site.lessons[difficulty.index]
  const count = site.lessons.length
  if (!step) return null
  const pages = step.pages?.length ?? 0
  const longest = Math.max(1, ...site.lessons.map(entry => entry.pages?.length ?? 0))
  const done = site.progress.completedLessonIds.includes(step.id)
  const prerequisite = lessonToFinishFirst(site, step.id)
  const statusText = done ? 'Finished' : prerequisite ? `After Lesson ${prerequisite.number}` : 'Ready'
  return (
    <div className="osu-difficulty" data-muted={prerequisite ? true : undefined}>
      <WedgeBackground />
      <div className="osu-difficulty-name osu-unshear">
        {prerequisite ? (
          <span className="osu-star-rating osu-star-rating-muted" data-size="regular">
            <span className="osu-star-rating-label">Lesson</span>
            <span className="osu-star-rating-text">{difficulty.index + 1}</span>
          </span>
        ) : (
          <StarRatingDisplay index={difficulty.index} count={count} size="regular" />
        )}
        <span className="osu-difficulty-name-line">
          <span className="osu-difficulty-text">{step.name}</span>
          {!lesson.madeWithAi && (
            <>
              <span className="osu-difficulty-mapped-by"> by </span>
              <span className="osu-difficulty-mapper">{course.author}</span>
            </>
          )}
        </span>
      </div>
      <div className="osu-difficulty-statistics-box">
        <div className="osu-difficulty-statistics osu-unshear">
          <div className="osu-difficulty-statistics-flow">
            <StatisticDifficulty label={difficulty.chosen ? 'This Lesson' : 'Next Lesson'} value={index => `${index} of ${count}`} amount={difficulty.index + 1} maximum={count} />
            {pages > 0 && <StatisticDifficulty label="Pages" value={() => String(pages)} amount={pages} maximum={longest} />}
          </div>
          <div className="osu-difficulty-statistics-flow">
            <StatisticDifficulty label="Progress" value={() => `${Math.round((course.completedLessons / Math.max(1, count)) * 100)}%`} amount={course.completedLessons} maximum={count} />
            <StatisticDifficulty label="Status" value={() => statusText} amount={done ? 1 : 0} maximum={1} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** BeatmapTitleWedge.StatisticDifficulty: a bar, a label and a value. */
function StatisticDifficulty({ label, value, amount, maximum }: { label: string; value: (amount: number) => string; amount: number; maximum: number }) {
  const fill = maximum === 0 ? 0 : Math.min(1, Math.max(0, amount / maximum))
  return (
    <span className="osu-statistic-difficulty">
      <span className="osu-statistic-difficulty-bars" aria-hidden="true">
        <span className="osu-statistic-difficulty-bar" style={{ '--fill': fill } as CSSProperties} />
      </span>
      <span className="osu-statistic-difficulty-label">{label}</span>
      <span className="osu-statistic-difficulty-value">{value(amount)}</span>
    </span>
  )
}
