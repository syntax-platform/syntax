import { useState, type MouseEvent, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useShownTheme } from '../core/theme/colorMode'
import type { CourseCoverCourse } from '../components/CourseCover'
import { courseColorVars, LessonSteps } from '../home/HomeDecor'
import { Slot } from '../slots/Part'
import { PressFace, PressName } from '../ui/key'
import { OfficialMark } from '../components/OfficialMark'
import { sceneForLesson } from './courseSceneMap'
import { PixelSceneCanvas } from './PixelSceneCanvas'
import './lessonTile.css'

/** A lesson's pixel picture in its own colour: the window of a lesson tile, without the tile. */
export function LessonPicture({ lesson, size = 'small', className }: {
  lesson: Pick<CourseCoverCourse, 'id' | 'hue' | 'art'>
  /** `small` is one still frame. `large` moves while it is on screen. */
  size?: 'small' | 'large'
  className?: string
}) {
  const dark = useShownTheme() === 'dark'
  return (
    <span className={className ? `sx-lesson-picture ${className}` : 'sx-lesson-picture'} data-size={size} style={courseColorVars(lesson.hue)} aria-hidden="true">
      <PixelSceneCanvas scene={sceneForLesson(lesson.id, lesson.art)} hue={lesson.hue} dark={dark} still={size === 'small'} />
    </span>
  )
}

/**
 * A lesson's pixel object on its own, with nothing behind it, to stand on a ground drawn around it: Home's lead and
 * first step, a class's picture. It stands still: on Home's lead it moves with the card, never by itself (owner,
 * 2026-12-13).
 */
export function LessonObject({ lesson, className }: {
  lesson: Pick<CourseCoverCourse, 'id' | 'hue' | 'art'>
  className?: string
}) {
  const dark = useShownTheme() === 'dark'
  return <PixelSceneCanvas scene={sceneForLesson(lesson.id, lesson.art)} hue={lesson.hue} dark={dark} still bare className={className} />
}

/**
 * A lesson as a raised key in its own colour, on Next Up's pattern: its pixel picture in a window, its name and how far
 * along on the floor under it. The whole key is what you press: nothing inside it is a second button. Under the pointer
 * the key lifts, its picture comes forward and plays, and the floor rises to show what comes next. The Library and
 * Community draw every lesson this way; `large` is the Library's Continue row.
 */
export function LessonTile({ lesson, line, next, href, onClick, ariaLabel, muted = false, justAdded = false, progress = false, large = false, official = false, added = false, badge, corner, testId }: {
  lesson: CourseCoverCourse
  /** The quiet line under the name. */
  line: ReactNode
  href: string
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void
  ariaLabel?: string
  /** What comes next, which the floor rises to show under the pointer, such as the next lesson's name. */
  next?: string
  /** It cannot be opened right now. */
  muted?: boolean
  justAdded?: boolean
  /** Show how far along it is, and a tick when it is done. */
  progress?: boolean
  /** Larger, for the lessons you were just doing. */
  large?: boolean
  /** Syntax made it: the check before its quiet line, so the name keeps the whole width. */
  official?: boolean
  /** A word or a mark in the picture's corner, where a finished lesson has its tick. */
  corner?: ReactNode
  /** Already in the Library, seen from a place that offers more: greyed and still, still readable and pressable. */
  added?: boolean
  /** A mark at the picture's top left, such as Featured. */
  badge?: ReactNode
  testId?: string
}) {
  const dark = useShownTheme() === 'dark'
  const [held, setHeld] = useState(false)
  const { completedLessons: done, totalLessons: total } = lesson
  const finished = progress && total > 0 && done >= total

  return (
    <PressFace
      className="sx-lesson-tile"
      href={href}
      aria-label={ariaLabel}
      data-testid={testId}
      data-course-id={lesson.id}
      data-large={large || undefined}
      data-finished={finished || undefined}
      data-muted={muted || undefined}
      data-added={added || undefined}
      data-just-added={justAdded || undefined}
      data-held={held || undefined}
      style={courseColorVars(lesson.hue)}
      onClick={onClick}
      onPointerEnter={event => setHeld(event.pointerType === 'mouse')}
      onPointerLeave={() => setHeld(false)}
    >
      <span className="sx-lesson-tile-window">
        <span className="sx-lesson-tile-scene">
          <PixelSceneCanvas scene={sceneForLesson(lesson.id, lesson.art)} hue={lesson.hue} dark={dark} still={muted || added} priority={held} />
        </span>
        {badge ? <span className="sx-lesson-tile-mark">{badge}</span> : <Slot id="library.card.badge@1" model={{ course: lesson }} className="sx-lesson-tile-badge" />}
        {finished && (
          <span className="sx-lesson-tile-done" data-testid="course-done-tick">
            <Check size={14} strokeWidth={3.2} aria-hidden="true" />
          </span>
        )}
        {corner && <span className="sx-lesson-tile-corner">{corner}</span>}
      </span>
      <span className="sx-lesson-tile-words">
        {progress && done > 0 && !finished && (
          <span className="sx-lesson-tile-steps" data-testid="course-progress-plate"><LessonSteps total={total} done={done} /></span>
        )}
        <span className="sx-lesson-tile-name"><PressName>{lesson.name}</PressName></span>
        <span className="sx-lesson-tile-foot">
          {official && <OfficialMark size={15} />}
          <span className="sx-lesson-tile-line">{line}</span>
          {next && !muted && (
            <span className="sx-lesson-tile-next" aria-hidden="true">
              {next}
            </span>
          )}
        </span>
      </span>
    </PressFace>
  )
}
