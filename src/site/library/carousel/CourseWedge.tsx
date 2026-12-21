// Ported from osu! (MIT, Copyright (c) 2025 ppy Pty Ltd; see ./LICENCE):
//   osu.Game/Screens/Select/BeatmapTitleWedge.cs (status pill, title, subtitle, statistics; the enter motion)
//   osu.Game/Screens/Select/SongSelect.cs (the sheared wedge on the left of the carousel)
// The wedge tells about the chosen course: where it stands, its name and maker, how far along, and the one key that
// opens it. Its picture plays here, the only one in the carousel that moves.

import { Info } from 'lucide-react'
import { getNextLessonForCourse } from '../../courses'
import { Key } from '../../ui/key'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

const STANDING = { 'not-started': 'Not Started', 'in-progress': 'Continue', finished: 'Finished' } as const
const OPEN_WORDS = { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' } as const

export function CourseWedge({
  lesson,
  lastPlayed,
  dark,
  openLabel,
  onOpen,
  onDetails,
}: {
  lesson: YourLesson
  lastPlayed: boolean
  dark: boolean
  /** The chosen lesson's name, when a lesson rather than the course is chosen. */
  openLabel?: string
  onOpen: () => void
  onDetails: () => void
}) {
  const { site, course, madeWithAi } = lesson
  const state = getCourseState(course)
  const pill = madeWithAi && !course.hasOpenedLesson ? 'Just Made' : lastPlayed ? 'Last Played' : STANDING[state]
  const next = state === 'finished' ? null : getNextLessonForCourse(site)
  return (
    // Keyed by course, so a new choice enters as the wedge does when song select opens.
    <section className="sx-carousel-wedge" key={course.id} style={courseColorVars(course.hue)} aria-label={course.name} data-testid="carousel-wedge">
      <div className="sx-carousel-wedge-art" aria-hidden="true">
        <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} priority />
      </div>
      <div className="sx-carousel-wedge-words">
        <span className="sx-carousel-wedge-pill">{pill}</span>
        <h2 className="sx-carousel-wedge-title">{course.name}</h2>
        <p className="sx-carousel-wedge-subtitle">{madeWithAi ? 'Made With AI' : [course.subject, course.author].filter(Boolean).join(' · ')}</p>
        <dl className="sx-carousel-wedge-stats">
          <div>
            <dt>Lessons</dt>
            <dd>{course.totalLessons}</dd>
          </div>
          <div>
            <dt>Finished</dt>
            <dd>
              {course.completedLessons} of {course.totalLessons}
            </dd>
          </div>
          {next && (
            <div className="sx-carousel-wedge-next">
              <dt>{next.lessonNumber === 1 ? 'First' : 'Next'}</dt>
              <dd>{next.lessonTitle}</dd>
            </div>
          )}
        </dl>
        {site.quietLine && <p className="sx-carousel-wedge-about">{site.quietLine}</p>}
        <div className="sx-carousel-wedge-keys">
          <Key size="small" tone="course" onClick={onOpen} data-testid="carousel-open">
            {openLabel ? `Open ${openLabel}` : OPEN_WORDS[state]}
          </Key>
          <button type="button" className="sx-carousel-wedge-details" onClick={onDetails} aria-label={`Details for ${course.name}`}>
            <Info size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
