import { onEscape } from '../core/escape'
import { movesFor } from '../core/whenIdle'
import { useLayoutEffect, useRef } from 'react'
import { courseColorVars } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { startSynced } from '../ui/motion/clock'
import { nextLessonArrival } from './lessonArrival'
import { endLessonDoorRun, placeOfCourse, useLessonDoorRun, type LessonDoorRun } from './lessonDoor'
import './lessonCover.css'

const OPEN_MS = 440
const CLOSE_MS = 420
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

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
  if (!box || !width || !height) return `translate(0, ${height}px)`
  const top = Math.max(0, box.top)
  const bottom = Math.min(height, box.bottom)
  return `translate(${box.left}px, ${top}px) scale(${Math.max(0.02, box.width / width)}, ${Math.max(0.02, (bottom - top) / height)})`
}

function Cover({ run }: { run: LessonDoorRun }) {
  const { course } = run
  const ground = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let gone = false
    let underway = false
    let cancelArrival: (() => void) | null = null
    const stops: Array<() => void> = []
    const animations: Animation[] = []
    const track = (anim: Animation) => {
      animations.push(anim)
      return anim
    }
    const sheet = ground.current!
    const words = inside.current!
    // No animations here, such as in a unit test: change the page and be done.
    if (typeof sheet.animate !== 'function') {
      run.show()
      endLessonDoorRun(run.id)
      return
    }

    const open = async () => {
      const grow = track(sheet.animate([{ transform: squeezedInto(run.from) }, { transform: 'none' }], { duration: OPEN_MS, easing: EASE, fill: 'both' }))
      // Over what is written there its colour comes, and is not suddenly there.
      const colour = track(sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100, easing: 'ease-out', fill: 'backwards' }))
      const wordsIn = track(words.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 110, easing: EASE, fill: 'both' }))
      stops.push(startSynced([grow, colour, wordsIn], () => !gone))
      // Escape before the window is covered turns the same movement round.
      const stay = onEscape(() => {
        if (underway || gone) return
        gone = true
        wordsIn.cancel()
        const wordsOut = track(words.animate([{ opacity: 0 }], { duration: 120, fill: 'forwards' }))
        grow.play()
        grow.reverse()
        void Promise.allSettled([grow.finished, wordsOut.finished]).finally(() => endLessonDoorRun(run.id))
      })
      try {
        await grow.finished
      } finally {
        stay()
      }
      if (gone) return
      underway = true
      const arrival = nextLessonArrival(8000)
      cancelArrival = arrival.cancel
      run.show()
      await arrival.promise
      await frames(2)
      if (gone) return
      // The name has gone before the lesson is seen, or two texts lie over each other.
      movesFor(320)
      const wordsOut = track(words.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-20px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }))
      const fadeOut = track(sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, delay: 80, easing: 'ease-out', fill: 'forwards' }))
      stops.push(startSynced([wordsOut, fadeOut], () => !gone))
      await fadeOut.finished
      endLessonDoorRun(run.id)
    }

    const close = async () => {
      words.style.opacity = '0'
      // Keep opacity held at 1 while the underlying route swaps, so slow devices never flash back to transparent.
      const fadeIn = track(sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'ease-out', fill: 'forwards' }))
      stops.push(startSynced([fadeIn], () => !gone))
      await fadeIn.finished
      if (gone) return
      run.show()
      await frames(2)
      if (gone) return
      movesFor(CLOSE_MS)
      const home = placeOfCourse(course.id)
      const shrink = track(sheet.animate([{ transform: 'none' }, { transform: squeezedInto(home) }], { duration: CLOSE_MS, easing: EASE, fill: 'forwards' }))
      const anims = [shrink]
      if (home) {
        anims.push(track(sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay: CLOSE_MS - 200, easing: 'ease-in', fill: 'forwards' })))
      }
      stops.push(startSynced(anims, () => !gone))
      await shrink.finished
      endLessonDoorRun(run.id)
    }

    void (run.way === 'in' ? open() : close()).catch(() => {
      if (!gone) endLessonDoorRun(run.id)
    })
    return () => {
      gone = true
      cancelArrival?.()
      for (const stop of stops) stop()
      for (const anim of animations) anim.cancel()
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
