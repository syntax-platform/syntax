import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Award, Info, Lock, Play } from 'lucide-react'
import { useShownTheme } from '../../core/theme/colorMode'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { usePageVisible } from '../../frame/pageVisibility'
import { CourseGround, courseColorVars } from '../../home/HomeDecor'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { courseStatus } from './listLayout'

export interface PlayerRoomProps {
  lesson: YourLesson
  /** The lesson shown: the chosen one, or the one the course goes on with. */
  lessonIndex: number
  lastPlayed?: boolean
  startLabel: string
  onStart: () => void
  onPickLesson: (index: number) => void
  onDetails: () => void
  onSeeCard?: () => void
}

const STANDING = {
  'just-made': 'Just Made',
  'last-played': 'Last Played',
  'not-started': 'Not Started',
  'in-progress': 'Continue',
  finished: 'Finished',
} as const

/**
 * The course player: the chosen course as a room in its own colour, its pixel picture standing on the floor, and one large
 * key to start the chosen lesson. The lessons themselves are in the list, and only there. The room is what grows over the screen when a lesson opens (LessonCover).
 */
export function PlayerRoom({ lesson, lessonIndex, lastPlayed = false, startLabel, onStart, onPickLesson, onDetails, onSeeCard }: PlayerRoomProps) {
  const { course, site } = lesson
  const status = courseStatus(lesson, lastPlayed ? course.id : null)
  const step = site.lessons[lessonIndex]
  const count = site.lessons.length
  const lockedBy = step ? lessonToFinishFirst(site, step.id) : null
  const pages = step?.pages?.length ?? 0
  const finishedStep = step ? site.progress.completedLessonIds.includes(step.id) : false
  const nextStepId = getCourseState(course) === 'finished' ? null : getNextLessonForCourse(site).lessonId
  const stepTag = lockedBy ? 'Locked' : finishedStep ? 'Finished' : step?.id === nextStepId ? 'Up Next' : null

  // A swipe across the room goes to the lesson beside this one.
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const onPointerUp = (event: PointerEvent) => {
    const from = swipe.current
    swipe.current = null
    if (!from || event.pointerType === 'mouse') return
    const dx = event.clientX - from.x
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(event.clientY - from.y) * 1.5) return
    const next = lessonIndex + (dx < 0 ? 1 : -1)
    if (next >= 0 && next < count) onPickLesson(next)
  }

  return (
    <section
      className="sx-room"
      aria-label={course.name}
      data-lesson-room=""
      data-testid="player-room"
      style={courseColorVars(course.hue)}
      onPointerDown={event => {
        swipe.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipe.current = null
      }}
    >
      <RoomScenes lesson={lesson} />

      <div className="sx-room-top sx-room-wedge" key={course.id}>
        <span className="sx-room-kicker">
          <b className="sx-player-tag">{STANDING[status]}</b>
          {lesson.madeWithAi ? 'Made With AI' : course.subject ?? site.author}
        </span>
        <h2 className="sx-room-title">{course.name}</h2>
        {site.quietLine && <p className="sx-room-about">{site.quietLine}</p>}
      </div>

      <div className="sx-room-floor sx-room-wedge">
        <div className="sx-room-now">
          <span className="sx-room-place">
            <span className="sx-room-course">{course.name} · </span>
            Lesson {lessonIndex + 1} of {count}
            {pages > 0 && ` · ${pages === 1 ? '1 Page' : `${pages} Pages`}`}
            {stepTag && <span className="sx-room-tag"> · {stepTag}</span>}
          </span>
          <span className="sx-room-lesson" data-testid="player-lesson-name">{step?.name ?? course.name}</span>
        </div>

        <div className="sx-room-actions">
          <button type="button" className="sx-room-start" disabled={Boolean(lockedBy)} onClick={onStart} data-testid="carousel-open">
            <span className="sx-room-start-face">
              {lockedBy ? <Lock strokeWidth={2.4} aria-hidden="true" /> : <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />}
              {startLabel}
            </span>
          </button>
          {onSeeCard && getCourseState(course) === 'finished' && (
            <button type="button" className="sx-room-side" onClick={onSeeCard} data-testid="carousel-view-card" aria-label="View Card">
              <Award strokeWidth={2} aria-hidden="true" />
              <span>View Card</span>
            </button>
          )}
          <button type="button" className="sx-room-side" onClick={onDetails} data-testid="carousel-details" aria-label="Course Details">
            <Info strokeWidth={2} aria-hidden="true" />
            <span>Details</span>
          </button>
        </div>
      </div>
    </section>
  )
}

/**
 * The room's wall, floor and picture. A new course's scene fades in over the one before, which stays whole underneath
 * until it is covered: however quickly courses are passed, the room never blinks to nothing between two of them.
 */
const RoomScenes = memo(function RoomScenes({ lesson }: { lesson: YourLesson }) {
  const dark = useShownTheme() === 'dark'
  const visible = usePageVisible()
  const [scenes, setScenes] = useState<readonly YourLesson[]>([lesson])
  const top = scenes.at(-1)!
  if (top.course.id !== lesson.course.id) {
    setScenes([...scenes.filter(scene => scene.course.id !== lesson.course.id).slice(-2), lesson])
  }
  // Where nothing animates, the end of the fade is never told, so the covered ones are dropped by the clock.
  useEffect(() => {
    if (scenes.length < 2) return
    const timer = window.setTimeout(() => setScenes(now => now.slice(-1)), 460)
    return () => window.clearTimeout(timer)
  }, [scenes])
  return (
    <>
      {scenes.map((scene, index) => {
        const { course } = scene
        const onTop = index === scenes.length - 1
        return (
          <div key={course.id} className="sx-room-scene" style={courseColorVars(course.hue) as CSSProperties} data-first={scenes.length === 1 || undefined} aria-hidden="true">
            <CourseGround courseId={course.id} />
            <div className="sx-room-object" data-room-object={onTop ? '' : undefined}>
              <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} bare still={!onTop || !visible} priority={onTop} />
            </div>
          </div>
        )
      })}
    </>
  )
})
