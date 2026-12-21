// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.MetadataDisplay.cs
// Mirrored onto the right of the screen. Keeps osu!'s slanted wedges while replacing the empty fail/retry
// colour bars with an interactive Lessons list so learners can see and pick every lesson directly.

import { Check, Play } from 'lucide-react'
import type { YourLesson } from '../yours'
import { formatWhen } from './BeatmapCarousel'
import { WedgeBackground } from './WedgeBackground'

const ORIGIN: Record<string, string> = { madeWithAi: 'Made With AI', community: 'Community', builtin: 'Syntax', imported: 'Imported' }

export function BeatmapMetadataWedge({
  lesson,
  selectedLessonId,
  onSelectLesson,
}: {
  lesson: YourLesson
  selectedLessonId?: string | null
  onSelectLesson?: (lessonId: string) => void
}) {
  const { course, site } = lesson
  const done = new Set(site.progress.completedLessonIds)
  return (
    <div className="osu-metadata-wedge">
      <div className="osu-metadata-wedge-box">
        <WedgeBackground />
        <div className="osu-metadata-wedge-content osu-unshear">
          <div className="osu-metadata-grid">
            <div>
              <MetadataDisplay label="Made By" value={course.author} />
              <MetadataDisplay label="Subject" value={course.subject} />
            </div>
            <div>
              <MetadataDisplay label="From" value={site.origin ? ORIGIN[site.origin] : null} />
              <MetadataDisplay label="Lessons" value={String(course.totalLessons)} />
            </div>
            <div>
              <MetadataDisplay label="Added" value={formatWhen(course.addedAt)} />
              <MetadataDisplay
                label={course.finishedAt ? 'Finished' : 'Progress'}
                value={
                  formatWhen(course.finishedAt) ??
                  (done.size > 0 ? `${done.size} of ${site.lessons.length}` : 'Not Started')
                }
              />
            </div>
          </div>
          <MetadataDisplay label="About" value={site.quietLine} wrap />
        </div>
      </div>
      {site.lessons.length > 0 && (
        <div className="osu-metadata-wedge-box" data-second>
          <WedgeBackground />
          <div className="osu-metadata-wedge-content osu-unshear" data-graph>
            <div className="osu-lessons-head">
              <span className="osu-metadata-label">Lessons</span>
              <span className="osu-lessons-summary">
                {done.size} of {site.lessons.length} finished
              </span>
            </div>
            <ol className="osu-lessons-list" aria-label={`${done.size} of ${site.lessons.length} lessons finished`}>
              {site.lessons.map((step, index) => {
                const finished = done.has(step.id)
                const active = selectedLessonId === step.id
                const pages = step.pages?.length ?? 0
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      className="osu-lessons-row"
                      data-done={finished || undefined}
                      data-active={active || undefined}
                      onClick={() => onSelectLesson?.(step.id)}
                    >
                      <span className="osu-lessons-row-icon" aria-hidden="true">
                        {finished ? <Check strokeWidth={3} /> : <Play fill="currentColor" strokeWidth={0} />}
                      </span>
                      <span className="osu-lessons-row-num">{index + 1}.</span>
                      <span className="osu-lessons-row-name">{step.name}</span>
                      {pages > 0 && (
                        <span className="osu-lessons-row-pages">
                          {pages === 1 ? '1 Page' : `${pages} Pages`}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}

/** BeatmapMetadataWedge.MetadataDisplay: a label in Content1 above its value in Content2, or a dash. */
function MetadataDisplay({ label, value, wrap = false }: { label: string; value: string | null | undefined; wrap?: boolean }) {
  return (
    <div className="osu-metadata-display" data-wrap={wrap || undefined}>
      <span className="osu-metadata-label">{label}</span>
      <span className="osu-metadata-value">{value || '-'}</span>
    </div>
  )
}
