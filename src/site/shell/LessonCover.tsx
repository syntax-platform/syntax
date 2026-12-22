import { useLayoutEffect, useRef, useState } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { layOutStage } from '../library/player/stageLayout'
import { ART_PX, footOf, groundWidth, paintGround, paintSky, seedOf } from '../library/player/worldArt'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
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

/** The course's own world over the whole screen while a lesson opens or closes underneath (lessonDoor.ts). */
export function LessonCover() {
  const run = useLessonDoorRun()
  return run ? <Cover key={run.id} run={run} /> : null
}

function Cover({ run }: { run: LessonDoorRun }) {
  const { course } = run
  const dark = useShownTheme() === 'dark'
  // The same picture as in the Library, so from there the sky holds still and only the ground comes up.
  const [at] = useState(() => layOutStage(window.innerWidth, window.innerHeight))
  const cover = useRef<HTMLDivElement>(null)
  const sky = useRef<HTMLCanvasElement>(null)
  const ground = useRef<HTMLDivElement>(null)
  const land = useRef<HTMLCanvasElement>(null)
  const object = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const done = course.progress.completedLessonIds.length / Math.max(1, course.lessons.length)
    if (sky.current) paintSky(sky.current, at, course.cover.hue, dark, seedOf(course.id))
    if (land.current) paintGround(land.current, at, course.cover.hue, dark, done)
  }, [at, course, dark])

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
      if (document.querySelector('[data-room-object]')?.checkVisibility?.()) {
        // From the Library the picture is the same one, so only its keys and its card go, and the course's thing leaps.
        root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' })
        object.current!.animate(
          [{ transform: 'none' }, { transform: 'scale(1.05, 0.9)', offset: 0.16 }, { transform: 'translateY(-52px) scale(0.98, 1.04)', offset: 0.5 }, { transform: 'scale(1.03, 0.96)', offset: 0.84 }, { transform: 'none' }],
          { duration: 560, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        )
      } else {
        sky.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
        sheet.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 460, easing: SHEET })
        object.current!.animate([{ transform: 'translateY(90px) scale(0.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 120, easing: QUINT, fill: 'backwards' })
      }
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
      if (/^\/library/.test(run.path)) {
        await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).finished
      } else {
        for (const part of [sky.current!, object.current!]) part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' })
        await sheet.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 480, easing: SHEET, fill: 'forwards' }).finished
      }
      if (gone) return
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

  const lesson = course.lessons.find(item => item.id === run.lessonId)
  const width = groundWidth(at)
  const foot = footOf(sceneForLesson(course.id, course.cover.art), course.cover.hue)
  return (
    <div ref={cover} className="sx-lesson-cover" data-way={run.way} role={run.way === 'in' ? 'status' : undefined} data-testid="lesson-cover">
      <canvas
        ref={sky}
        className="sx-lesson-cover-sky sx-pixels"
        style={{ width: Math.ceil(at.width / ART_PX) * ART_PX, height: Math.ceil(at.height / ART_PX) * ART_PX }}
        aria-hidden="true"
      />
      <div ref={ground} className="sx-lesson-cover-ground" style={{ top: at.rim }}>
        <canvas ref={land} className="sx-pixels" style={{ width, marginLeft: -width / 2 }} aria-hidden="true" />
      </div>
      <div ref={object} className="sx-lesson-cover-object" style={{ top: at.rim - 6 - at.object.height * foot, width: at.object.width, height: at.object.height, marginLeft: -at.object.width / 2 }}>
        <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} />
      </div>
      {run.way === 'in' && (
        <div ref={words} className="sx-lesson-cover-words" style={{ top: at.rim + 44 }}>
          <strong>{lesson?.name}</strong>
          <span>{course.name}</span>
        </div>
      )}
    </div>
  )
}
