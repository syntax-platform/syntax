import { useLayoutEffect, useRef } from 'react'
import { courseColorVars } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { endLessonDoorRun, nextLessonArrival, placeOfCourse, useLessonDoorRun, type LessonDoorRun } from './lessonDoor'
import { TRAVEL_EASE } from './travel'
import './lessonCover.css'

const OPEN_MS = 440
const CLOSE_MS = 420

const frames = (count: number) =>
  new Promise<void>(resolve => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve())
    step(count)
  })

/** The colour of a course over the whole window while its lesson opens or closes underneath (lessonDoor.ts). */
export function LessonCover() {
  const run = useLessonDoorRun()
  return run ? <Cover key={run.id} run={run} /> : null
}

/** The window's own box, squeezed into the box of what was pressed. */
function squeezedInto(box: DOMRect | null): string {
  const { innerWidth: width, innerHeight: height } = window
  if (!box) return `translate(0, ${height}px)`
  const top = Math.max(0, box.top)
  const bottom = Math.min(height, box.bottom)
  return `translate(${box.left}px, ${top}px) scale(${box.width / width}, ${Math.max(0.02, (bottom - top) / height)})`
}

function Cover({ run }: { run: LessonDoorRun }) {
  const { course } = run
  const ground = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let gone = false
    let underway = false
    const sheet = ground.current!
    const words = inside.current!
    // No animations here, such as in a unit test: change the page and be done.
    if (typeof sheet.animate !== 'function') {
      run.navigate(run.path)
      endLessonDoorRun(run.id)
      return
    }

    const open = async () => {
      const grow = sheet.animate([{ transform: squeezedInto(run.from) }, { transform: 'none' }], { duration: OPEN_MS, easing: TRAVEL_EASE, fill: 'backwards' })
      words.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 110, easing: TRAVEL_EASE, fill: 'backwards' })
      // Escape before the window is covered turns the same movement round.
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || underway) return
        event.preventDefault()
        event.stopPropagation()
        gone = true
        words.animate([{ opacity: 0 }], { duration: 120, fill: 'forwards' })
        grow.reverse()
        void grow.finished.finally(() => endLessonDoorRun(run.id))
      }
      window.addEventListener('keydown', onKeyDown, true)
      try {
        await grow.finished
      } finally {
        window.removeEventListener('keydown', onKeyDown, true)
      }
      if (gone) return
      underway = true
      const arrived = nextLessonArrival(8000)
      run.navigate(run.path)
      await arrived
      await frames(2)
      if (gone) return
      words.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-20px)' }], { duration: 160, easing: 'ease-out', fill: 'forwards' })
      await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished
      endLessonDoorRun(run.id)
    }

    const close = async () => {
      words.style.opacity = '0'
      await sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'ease-out' }).finished
      if (gone) return
      run.navigate(run.path)
      await frames(2)
      if (gone) return
      const home = placeOfCourse(course.id)
      const shrink = sheet.animate([{ transform: 'none' }, { transform: squeezedInto(home) }], { duration: CLOSE_MS, easing: TRAVEL_EASE, fill: 'forwards' })
      if (home) sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay: CLOSE_MS - 200, easing: 'ease-in', fill: 'forwards' })
      await shrink.finished
      endLessonDoorRun(run.id)
    }

    void (run.way === 'in' ? open() : close()).catch(() => {
      if (!gone) endLessonDoorRun(run.id)
    })
    return () => {
      gone = true
    }
  }, [run])

  const lesson = course.lessons.find(item => item.id === run.lessonId)
  return (
    <div className="sx-door sx-course-colors" style={courseColorVars(course.cover.hue)} role={run.way === 'in' ? 'status' : undefined} data-testid="lesson-cover">
      <div ref={ground} className="sx-door-ground" />
      <div ref={inside} className="sx-door-words">
        <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} />
        {run.way === 'in' && <strong>{lesson?.name}</strong>}
        {run.way === 'in' && <span>{course.name}</span>}
      </div>
    </div>
  )
}
