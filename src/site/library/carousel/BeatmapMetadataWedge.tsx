// Syntax-native course metadata and interactive lessons list for the right side of the New Library.
// Replaces the plain colour blocks and bare dashes with clean, readable course details and selectable lesson rows.

import { Check, Play } from 'lucide-react'
import type { YourLesson } from '../yours'
import { formatWhen } from './BeatmapCarousel'

const ORIGIN: Record<string, string> = {
  madeWithAi: 'Made With AI',
  community: 'Community',
  builtin: 'Syntax',
  imported: 'Imported',
}

export function BeatmapMetadataWedge({
  lesson,
  selectedLessonId,
  onSelectLesson,
}: {
  lesson: YourLesson
  selectedLessonId: string | null
  onSelectLesson: (lessonId: string) => void
}) {
  const { course, site } = lesson
  const done = new Set(site.progress.completedLessonIds)
  const finishedWhen = formatWhen(course.finishedAt)
  const progressValue = finishedWhen ?? (course.completedLessons > 0 ? `${course.completedLessons} of ${course.totalLessons}` : 'Not Started')

  return (
    <div className="osu-metadata-wedge">
      <div className="osu-metadata-card">
        {site.quietLine && <p className="osu-metadata-about">{site.quietLine}</p>}
        <div className="osu-metadata-grid">
          <MetadataDisplay label="Made By" value={course.author} />
          <MetadataDisplay label="From" value={site.origin ? ORIGIN[site.origin] : null} />
          <MetadataDisplay label="Subject" value={course.subject} />
          <MetadataDisplay label="Added" value={formatWhen(course.addedAt)} />
          <MetadataDisplay label={finishedWhen ? 'Finished' : 'Progress'} value={progressValue} />
        </div>
      </div>

      {site.lessons.length > 0 && (
        <div className="osu-metadata-card osu-lessons-card">
          <div className="osu-lessons-card-head">
            <span className="osu-metadata-label">Lessons</span>
            <span className="osu-lessons-card-count">
              {done.size} of {site.lessons.length} finished
            </span>
          </div>
          <ul className="osu-lesson-list" aria-label="Lessons in this course">
            {site.lessons.map((step, index) => {
              const isDone = done.has(step.id)
              const isSelected = selectedLessonId === step.id
              const pages = step.pages?.length ?? 0
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    className="osu-lesson-list-row"
                    data-done={isDone || undefined}
                    data-selected={isSelected || undefined}
                    onClick={() => onSelectLesson(step.id)}
                  >
                    <span className="osu-lesson-list-icon" aria-hidden="true">
                      {isDone ? <Check size={13} strokeWidth={2.75} /> : <Play size={11} fill="currentColor" strokeWidth={0} />}
                    </span>
                    <span className="osu-lesson-list-num">{index + 1}.</span>
                    <span className="osu-lesson-list-name">{step.name}</span>
                    {pages > 0 && (
                      <span className="osu-lesson-list-pages">
                        {pages} {pages === 1 ? 'Page' : 'Pages'}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

function MetadataDisplay({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="osu-metadata-display">
      <span className="osu-metadata-label">{label}</span>
      <span className="osu-metadata-value">{value}</span>
    </div>
  )
}
