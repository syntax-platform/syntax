// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.MetadataDisplay.cs
// Mirrored onto the right of the screen. Creator, genre, source, language, submitted and ranked become who made the
// course, its subject, where it came from, how many lessons, when it was added and when it was finished. The user tags
// hold the course's description. The ratings wedge is left out; the fail and retry graph becomes one bar per lesson,
// as tall as the lesson is long, lit once it is finished.

import type { CSSProperties } from 'react'
import type { YourLesson } from '../yours'
import { formatWhen } from './BeatmapCarousel'
import { forStarDifficulty, starsForLesson } from './OsuColour'
import { WedgeBackground } from './WedgeBackground'

const ORIGIN: Record<string, string> = { madeWithAi: 'Made With AI', community: 'Community', builtin: 'Syntax', imported: 'Imported' }

export function BeatmapMetadataWedge({ lesson }: { lesson: YourLesson }) {
  const { course, site } = lesson
  const done = new Set(site.progress.completedLessonIds)
  const longest = Math.max(1, ...site.lessons.map(step => step.pages?.length ?? 1))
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
      {site.lessons.length > 1 && (
        <div className="osu-metadata-wedge-box" data-second>
          <WedgeBackground />
          <div className="osu-metadata-wedge-content osu-unshear" data-graph>
            <span className="osu-metadata-label">Lessons</span>
            <div className="osu-lesson-graph" aria-label={`${done.size} of ${site.lessons.length} lessons finished`}>
              {site.lessons.map((step, index) => (
                <span
                  key={step.id}
                  className="osu-lesson-graph-bar"
                  data-done={done.has(step.id) || undefined}
                  title={step.name}
                  style={
                    {
                      '--height': (step.pages?.length ?? 1) / longest,
                      '--colour': forStarDifficulty(starsForLesson(index, site.lessons.length)),
                    } as CSSProperties
                  }
                />
              ))}
            </div>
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
