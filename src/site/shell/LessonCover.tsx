import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { CourseGround, courseColorVars } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { endLessonDoorRun, nextLessonArrival, useLessonDoorRun, type LessonDoorRun } from './lessonDoor'
import './lessonCover.css'

const QUINT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)'
/** Long enough to read the lesson's name, counted from the press. */
const READ_MS = 820

const frames = (count: number) =>
  new Promise<void>(resolve => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve())
    step(count)
  })
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

/** From a sheet over the whole window to one whose inner edge meets the player's: how far, and which way. */
function towardsRoom(): string {
  const room = document.querySelector('[data-lesson-room]')?.getBoundingClientRect()
  if (!room || room.width === 0) return 'translateY(100%)'
  if (room.width > window.innerWidth * 0.9) return `translateY(${room.top}px)`
  return room.left > 1 ? `translateX(${room.left}px)` : `translateX(${room.right - window.innerWidth}px)`
}

/** The course's colour over the whole screen while a lesson opens or closes underneath (lessonDoor.ts). */
export function LessonCover() {
  const run = useLessonDoorRun()
  return run ? <Cover key={run.id} run={run} /> : null
}

function Cover({ run }: { run: LessonDoorRun }) {
  const cover = useRef<HTMLDivElement>(null)
  const ground = useRef<HTMLDivElement>(null)
  const object = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let gone = false
    let left = false
    const root = cover.current!
    const sheet = ground.current!
    // No animations here, such as in a unit test: change the page and be done.
    if (typeof root.animate !== 'function') {
      run.navigate(run.path)
      endLessonDoorRun(run.id)
      return
    }

    const open = async () => {
      const start = towardsRoom()
      sheet.animate([{ transform: start }, { transform: 'none' }], { duration: 460, easing: SHEET })
      // The room's picture, or on a phone, where the room has none, the open course's in the list.
      const from = [...document.querySelectorAll('[data-room-object], .sx-cl-row[data-expanded] .sx-cl-row-object')]
        .map(picture => picture.getBoundingClientRect())
        .reverse()
        .find(box => box.width > 0)
      const to = object.current!.getBoundingClientRect()
      const placed = from && from.width > 0 && to.width > 0
      object.current!.animate(
        placed
          ? [
              { transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.bottom - to.bottom}px) scale(${from.width / to.width})` },
              { transform: 'none' },
            ]
          : [{ transform: 'translateY(60px) scale(0.9)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 560, easing: QUINT, fill: 'backwards', delay: placed ? 0 : 120 },
      )
      words.current!.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], {
        duration: 360,
        delay: 200,
        easing: QUINT,
        fill: 'backwards',
      })
      await wait(READ_MS)
      if (gone) return
      left = true
      const arrived = nextLessonArrival(8000)
      run.navigate(run.path)
      await arrived
      await frames(3)
      if (gone) return
      object.current?.animate([{ transform: 'none' }, { transform: 'scale(1.08)' }], { duration: 380, easing: QUINT, fill: 'forwards' })
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, easing: 'ease-out', fill: 'forwards' }).finished
      endLessonDoorRun(run.id)
    }

    const close = async () => {
      left = true
      await root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }).finished
      if (gone) return
      run.navigate(run.path)
      // The page behind has been kept, so it is there within a few frames; a page that has to load shows its own outline.
      await wait(60)
      await frames(3)
      if (gone) return
      const end = towardsRoom()
      await sheet.animate([{ transform: 'none' }, { transform: end }], { duration: 480, easing: SHEET, fill: 'forwards' }).finished
      if (gone) return
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished
      endLessonDoorRun(run.id)
    }

    const failed = () => {
      if (!gone) endLessonDoorRun(run.id)
    }
    void (run.way === 'in' ? open() : close()).catch(failed)

    // Until the page has changed, Escape turns back.
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation()
      if (event.key !== 'Escape' || left) return
      event.preventDefault()
      gone = true
      root
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' })
        .finished.finally(() => endLessonDoorRun(run.id))
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      gone = true
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [run])

  const lesson = run.course.lessons.find(item => item.id === run.lessonId)
  return (
    <div
      ref={cover}
      className="sx-lesson-cover"
      style={courseColorVars(run.course.cover.hue) as CSSProperties}
      data-way={run.way}
      role={run.way === 'in' ? 'status' : undefined}
      data-testid="lesson-cover"
    >
      <div ref={ground} className="sx-lesson-cover-ground">
        <CourseGround courseId={run.course.id} />
      </div>
      {run.way === 'in' && (
        <div className="sx-lesson-cover-middle">
          <div ref={object} className="sx-lesson-cover-object">
            <LessonObject lesson={{ id: run.course.id, hue: run.course.cover.hue, art: run.course.cover.art }} />
          </div>
          <div ref={words} className="sx-lesson-cover-words">
            <strong>{lesson?.name}</strong>
            <span>{run.course.name}</span>
          </div>
        </div>
      )}
    </div>
  )
}
