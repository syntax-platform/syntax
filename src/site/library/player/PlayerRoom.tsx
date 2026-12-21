import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Award, Check, ChevronLeft, ChevronRight, Info, Lock, Play } from 'lucide-react'
import { useShownTheme } from '../../core/theme/colorMode'
import { lessonToFinishFirst } from '../../course/courseReading'
import { usePageVisible } from '../../frame/pageVisibility'
import { CourseGround, courseColorVars } from '../../home/HomeDecor'
import { hasOwnScene, sceneForLesson } from '../../pixelCards/courseSceneMap'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { SCENE_SKILLS } from '../../pixelCards/scenes'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

export interface PlayerRoomProps {
  lesson: YourLesson
  /** The lesson shown: the chosen one, or the one the course goes on with. */
  lessonIndex: number
  startLabel: string
  onStart: () => void
  onPickLesson: (index: number) => void
  onDetails: () => void
  onSeeCard?: () => void
}

/** How many lessons the row under the picture shows at once. More than this and it moves along with the chosen one. */
const TRACK_LENGTH = 9

/**
 * The course player: the chosen course as a room in its own colour, its pixel picture standing on the floor, one large key to
 * start under it, and the course's lessons as a track across the floor. The room is what grows over the screen when a lesson opens (LessonCover).
 */
export function PlayerRoom({ lesson, lessonIndex, startLabel, onStart, onPickLesson, onDetails, onSeeCard }: PlayerRoomProps) {
  const { course, site } = lesson
  const step = site.lessons[lessonIndex]
  const count = site.lessons.length
  const lockedBy = step ? lessonToFinishFirst(site, step.id) : null
  const pages = step?.pages?.length ?? 0
  const done = new Set(site.progress.completedLessonIds)
  const facts = hasOwnScene(course.id) ? SCENE_SKILLS[sceneForLesson(course.id, course.art)]?.map(skill => skill.name) : site.doc.facts
  const first = Math.max(0, Math.min(lessonIndex - Math.floor(TRACK_LENGTH / 2), count - TRACK_LENGTH))
  const track = site.lessons.slice(first, first + TRACK_LENGTH)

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

      <div className="sx-room-top" key={course.id}>
        <span className="sx-room-kicker">{lesson.madeWithAi ? 'Made With AI' : course.subject ?? site.author}</span>
        <h2 className="sx-room-title">{course.name}</h2>
        {site.quietLine && <p className="sx-room-about">{site.quietLine}</p>}
        {facts && facts.length > 0 && (
          <ul className="sx-room-facts" aria-label="What You'll Learn">
            {facts.slice(0, 3).map(fact => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="sx-room-floor">
        <div className="sx-room-now">
          <span className="sx-room-place">
            Lesson {lessonIndex + 1} of {count}
            {pages > 0 && ` · ${pages === 1 ? '1 Page' : `${pages} Pages`}`}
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

        <div className="sx-room-track" role="group" aria-label="Lessons">
          {count > TRACK_LENGTH && (
            <button type="button" className="sx-room-step is-arrow" aria-label="Previous Lesson" disabled={lessonIndex <= 0} onClick={() => onPickLesson(lessonIndex - 1)}>
              <ChevronLeft strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
          {track.map((item, at) => {
            const index = first + at
            const finished = done.has(item.id)
            const locked = Boolean(lessonToFinishFirst(site, item.id))
            return (
              <button
                key={item.id}
                type="button"
                className="sx-room-step"
                data-finished={finished || undefined}
                data-locked={locked || undefined}
                aria-current={index === lessonIndex ? 'step' : undefined}
                aria-label={`Lesson ${index + 1}, ${item.name}${finished ? ', finished' : locked ? ', locked' : ''}`}
                title={item.name}
                onClick={() => onPickLesson(index)}
              >
                {finished ? <Check strokeWidth={3} aria-hidden="true" /> : locked ? <Lock strokeWidth={2.4} aria-hidden="true" /> : index + 1}
              </button>
            )
          })}
          {count > TRACK_LENGTH && (
            <button type="button" className="sx-room-step is-arrow" aria-label="Next Lesson" disabled={lessonIndex >= count - 1} onClick={() => onPickLesson(lessonIndex + 1)}>
              <ChevronRight strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

/**
 * The room's wall, floor and picture. A new course's scene fades in over the one before, which stays whole underneath
 * until it is covered: however quickly courses are passed, the room never blinks to nothing between two of them.
 */
function RoomScenes({ lesson }: { lesson: YourLesson }) {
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
}
