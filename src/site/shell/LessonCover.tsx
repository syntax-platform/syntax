import { onEscape } from '../core/escape'
import { useLab } from '../core/labs'
import { movesFor, whenIdle } from '../core/whenIdle'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { courseColorVars } from '../home/HomeDecor'
import { LessonObject } from '../pixelCards/LessonTile'
import { startSynced } from '../ui/motion/clock'
import { nextLessonArrival } from './lessonArrival'
import { endLessonDoorRun, placeOfCourse, useLessonDoorRun, type LessonDoorRun } from './lessonDoor'
import './lessonCover.css'

const OPEN_MS = 440
const CLOSE_MS = 420
/** The robot is seen to fall for this long at least. A press cuts it short. */
const FALL_MS = 1150
/** The sky goes up as it lands. */
const LEAVES_MS = 560
/** From then until it stands. */
const LANDS_MS = 700
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

const frames = (count: number) =>
  new Promise<void>(resolve => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve())
    step(count)
  })

/** Brought here before it is needed. Where it is not here yet the door opens without it, and it comes up in the lesson. */
let robot: typeof import('../lesson/robot/flight') | null = null

/** What goes past it, near and far: single pixels, and streaks of them. */
const PASSES = Array.from({ length: 30 }, (_, n) => {
  const near = n % 5 === 0, far = n % 2 === 1, takes = (near ? 0.42 : far ? 1.25 : 0.72) + ((n * 5) % 7) * 0.05
  return { near, far, left: (n * 61 + 7) % 100, wide: near ? 10 : far ? 4 : 6, long: n % 3 === 2 ? 1 : near ? 9 : far ? 5 : 12, takes, after: -((n * 13) % 29) / 29 * takes }
})

/** Resolves after `ms`, or at the next press. */
const unlessPressed = (ms: number) => new Promise<void>(resolve => {
  const done = () => { window.clearTimeout(timer); for (const kind of ['pointerdown', 'keydown']) window.removeEventListener(kind, done, true); resolve() }
  const timer = window.setTimeout(done, ms)
  for (const kind of ['pointerdown', 'keydown']) window.addEventListener(kind, done, true)
})

/** The colour of a course over the whole window while its lesson opens or closes underneath (lessonDoor.ts). */
export function LessonCover({ hasRobot = false }: { hasRobot?: boolean }) {
  const run = useLessonDoorRun()
  const comes = useLab('readAloud') && hasRobot
  useEffect(() => {
    if (!comes) { robot = null; return }
    return whenIdle(() => void import('../lesson/robot/flight').then(made => { robot = made }, () => {}))
  }, [comes])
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
  const sky = useRef<HTMLDivElement>(null)
  const [flies] = useState(() => (run.way === 'in' ? robot : null))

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
      const coming = flies?.fallIn(run.from)
      const fallen = coming ? unlessPressed(FALL_MS) : null
      if (sky.current) track(sky.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160, easing: 'ease-out', fill: 'backwards' }))
      stops.push(startSynced([grow, colour, wordsIn], () => !gone))
      // Escape before the window is covered turns the same movement round.
      const stay = onEscape(() => {
        if (underway || gone) return
        gone = true
        coming?.leaves()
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
      await Promise.all([arrival.promise, fallen])
      await frames(2)
      if (gone) return coming?.leaves()
      const down = coming?.goes()
      // It falls out of the sky into the lesson: the sky goes up past it, with the name.
      if (coming) {
        movesFor(LEAVES_MS + LANDS_MS)
        const up = { duration: LEAVES_MS, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' } as const
        // All of it in one piece: three that go up side by side come apart in Firefox.
        const lifts = track(sheet.parentElement!.animate([{ transform: 'none' }, { transform: 'translateY(-112%)' }], up))
        stops.push(startSynced([lifts], () => !gone))
        await lifts.finished
        // What waits for the door to close would be seen to stop it in the air.
        await down
        endLessonDoorRun(run.id)
        return
      }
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
      {flies ? <div ref={sky} className="sx-door-sky">{PASSES.map(({ near, far, left, wide, long, takes, after }, n) => <i key={n} data-near={near || undefined} data-far={far || undefined} style={{ left: `${left}%`, width: wide, height: wide * long, animationDuration: `${takes}s`, animationDelay: `${after}s` }} />)}</div> : null}
      <div ref={inside} className="sx-door-words" data-robot={flies ? '' : undefined}>
        {flies ? null : <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} />}
        {run.way === 'in' && <strong>{lesson?.name}</strong>}
        {run.way === 'in' && <span>{course.name}</span>}
      </div>
    </div>
  )
}
