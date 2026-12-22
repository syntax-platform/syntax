import { Check, Lock } from 'lucide-react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { usePageVisible } from '../../frame/pageVisibility'
import { courseColorVars } from '../../home/HomeDecor'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import type { SyntaxHue } from '../../pixelCards/palette'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import type { StageLayout } from './stageLayout'
import { useTurn } from './useTurn'
import { ART_PX, footOf, groundWidth, growthAt, GROWTH_SIZE, paintGround, paintGrowth, paintSky, seedOf, type Growth } from './worldArt'

/** What the Library moves as you fly from world to world. */
export interface WorldParts {
  sky: HTMLElement
  body: HTMLElement
}

export interface WorldProps {
  /** Where this world is on the ring of worlds. */
  place: number
  onParts: (place: number, parts: WorldParts | null) => void
  lesson: YourLesson
  at: StageLayout
  dark: boolean
  /** Whether this is the world you are on, and not one waiting beside it. */
  here: boolean
  index: number
  onIndex: (index: number) => void
  onStart: () => void
  /** How the ground is turned from elsewhere: by the wheel, or by the words at the foot, which open when pulled up. */
  ground: RefObject<GroundGrip | null>
  onDetails: () => void
}

export interface GroundGrip {
  wheel: (delta: number, notch: boolean) => void
  words: ReturnType<ReturnType<typeof useTurn>['grip']>
}

interface Grown {
  at: number
  kind: Growth
  /** The lesson it grew for, or -1. */
  by: number
}

/** What stands on the rim: a flag and something living by each lesson that is finished, and more round a finished course. */
function whatGrew(lesson: YourLesson, seed: number): Grown[] {
  const { lessons, progress } = lesson.site
  const grown = lessons.flatMap((step, i): Grown[] =>
    progress.completedLessonIds.includes(step.id)
      ? [
          { at: i - 0.36, kind: growthAt(seed, i, 0), by: i },
          { at: i + 0.3, kind: 'flag', by: i },
        ]
      : [],
  )
  if (grown.length < lessons.length * 2) return grown
  return [...grown, ...[1.1, 1.8, 2.7].flatMap((beyond): Grown[] => [
    { at: -beyond, kind: growthAt(seed, -beyond, 2), by: -1 },
    { at: lessons.length - 1 + beyond, kind: growthAt(seed, beyond, 3), by: -1 },
  ])]
}

/** One course as a world: its sky, its thing over the ground, and its lessons on the ground that turns under you. */
export const World = memo(function World({ place, onParts, lesson, at, dark, here, index, onIndex, onStart, ground: held, onDetails }: WorldProps) {
  const { course, site } = lesson
  const visible = usePageVisible()
  const still = usePrefersReducedMotion()
  const seed = useMemo(() => seedOf(course.id), [course.id])
  const doneIds = site.progress.completedLessonIds
  const done = site.lessons.filter(step => doneIds.includes(step.id)).length
  const grown = done / Math.max(1, site.lessons.length)
  const growth = useMemo(() => whatGrew(lesson, seed), [lesson, seed])
  const scene = sceneForLesson(course.id, course.art)
  const foot = useMemo(() => footOf(scene, course.hue), [scene, course.hue])

  const sky = useRef<HTMLCanvasElement>(null)
  const ground = useRef<HTMLCanvasElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const object = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (sky.current) paintSky(sky.current, at, course.hue, dark, seed)
  }, [at, course.hue, dark, seed])
  useLayoutEffect(() => {
    if (ground.current) paintGround(ground.current, at, course.hue, dark, grown)
  }, [at, course.hue, dark, grown])
  useLayoutEffect(() => {
    onParts(place, { sky: sky.current!, body: body.current! })
    return () => onParts(place, null)
  }, [place, onParts])

  const keys = useRef(new Map<number, HTMLElement>())
  const plants = useRef(new Map<number, HTMLElement>())
  const draw = useCallback((front: number) => {
    const { radius, width, keyDepth } = at
    const edge = width / 2 + 90
    const stand = (node: HTMLElement, rel: number, r: number, scale: number) => {
      const angle = (rel * at.spacing) / radius
      const x = Math.sin(angle) * r
      const shown = scale > 0 && Math.abs(x) < edge && Math.abs(angle) < 1.4
      node.style.visibility = shown ? '' : 'hidden'
      if (shown) node.style.transform = `translate3d(${x.toFixed(2)}px, ${(radius - Math.cos(angle) * r).toFixed(2)}px, 0) scale(${scale.toFixed(3)})`
    }
    for (const [i, node] of keys.current) stand(node, i - front, radius - keyDepth, 1 + 0.32 * Math.max(0, 1 - Math.abs(i - front)))
    // What grows goes down as it comes to the course's thing, and up again on its other side.
    for (const [i, node] of plants.current) {
      const rel = growth[i]!.at - front
      const clear = (Math.abs(rel) * at.spacing - at.object.width * 0.36) / (at.key * 0.5)
      stand(node, rel, radius, Math.min(1, Math.max(0, clear)))
    }
  }, [at, growth])
  const { grip, wheel: turnWheel } = useTurn({ index, first: 0, last: site.lessons.length - 1, draw, onIndex })
  const [hold, holdWords] = useMemo(() => {
    return [grip(at.spacing, 6), grip(at.spacing, 6, way => way === 'up' && onDetails())]
  }, [grip, at, onDetails])
  useLayoutEffect(() => {
    if (here) held.current = { wheel: (delta, notch) => turnWheel(delta, notch, at.spacing), words: holdWords }
  }, [here, held, turnWheel, at, holdWords])

  // Each lesson that comes to the front gives the course's thing a small hop.
  const stoodAt = useRef(index)
  useEffect(() => {
    if (stoodAt.current === index) return
    stoodAt.current = index
    if (still || !here || !visible) return
    object.current?.animate?.([{ transform: 'none' }, { transform: 'translateY(-14px) scale(0.99, 1.02)', offset: 0.36 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' })
  }, [index, here, still, visible])

  // What a lesson finished since this world was last looked at brought, which grows as you come back to it.
  const [seen] = useState(() => new Set(doneIds))

  const nextId = getCourseState(course) === 'finished' ? null : getNextLessonForCourse(site).lessonId
  const land = groundWidth(at)
  return (
    <section
      className="sx-world"
      style={{ ...courseColorVars(course.hue), '--rim': `${at.rim}px` } as CSSProperties}
      data-here={here || undefined}
      inert={!here || undefined}
      aria-label={course.name}
      data-testid={here ? 'player-room' : undefined}
    >
      <canvas
        ref={sky}
        className="sx-world-sky sx-pixels"
        style={{ width: Math.ceil(at.width / ART_PX) * ART_PX, height: Math.ceil(at.height / ART_PX) * ART_PX }}
        aria-hidden="true"
      />
      <div ref={body} className="sx-world-body">
        <div className="sx-world-ground" aria-hidden="true">
          <div className="sx-world-ring">
            {growth.map((thing, i) => (
              <span
                key={`${thing.at} ${thing.kind}`}
                ref={node => {
                  if (node) plants.current.set(i, node)
                  else plants.current.delete(i)
                }}
                className="sx-world-plant"
              >
                <Plant kind={thing.kind} hue={course.hue} dark={dark} px={at.short ? 2 : at.tight ? 3 : 4} fresh={thing.by >= 0 && !seen.has(site.lessons[thing.by]!.id)} />
              </span>
            ))}
          </div>
        </div>
        <div className="sx-world-object" style={{ top: at.rim - 6 - at.object.height * foot, width: at.object.width, height: at.object.height, marginLeft: -at.object.width / 2 }} aria-hidden="true">
          <div ref={object} className="sx-world-hop" data-room-object={here ? '' : undefined}>
            <PixelSceneCanvas scene={scene} hue={course.hue} dark={dark} bare still={!here || !visible} priority={here} />
          </div>
        </div>
        <div className="sx-world-ground" {...hold}>
          <canvas ref={ground} className="sx-world-land sx-pixels" style={{ width: land, marginLeft: -land / 2 }} aria-hidden="true" />
          <nav className="sx-world-ring" aria-label="Lessons" data-testid={here ? 'library-lessons' : undefined}>
            {site.lessons.map((step, i) => {
              const locked = Boolean(lessonToFinishFirst(site, step.id))
              const isDone = doneIds.includes(step.id)
              const front = i === index
              return (
                <button
                  key={step.id}
                  ref={node => {
                    if (node) keys.current.set(i, node)
                    else keys.current.delete(i)
                  }}
                  type="button"
                  className="sx-world-key"
                  data-front={front || undefined}
                  data-done={isDone || undefined}
                  data-next={step.id === nextId || undefined}
                  data-locked={locked || undefined}
                  aria-current={front || undefined}
                  aria-label={`Lesson ${i + 1}, ${step.name}${isDone ? ', finished' : locked ? ', locked' : ''}`}
                  data-testid={`world-lesson-${step.id}`}
                  onClick={() => (front ? onStart() : onIndex(i))}
                >
                  <span className="sx-world-key-face">
                    {locked ? <Lock strokeWidth={2.6} aria-hidden="true" /> : isDone && !front ? <Check strokeWidth={3.2} aria-hidden="true" /> : i + 1}
                  </span>
                </button>
              )
            })}
          </nav>
        </div>
      </div>
    </section>
  )
})

const Plant = memo(function Plant({ kind, hue, dark, px, fresh }: { kind: Growth; hue: SyntaxHue; dark: boolean; px: number; fresh: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (canvas.current) paintGrowth(canvas.current, kind, hue, dark)
  }, [kind, hue, dark])
  return <canvas ref={canvas} className="sx-pixels" data-fresh={fresh || undefined} onAnimationEnd={event => event.currentTarget.removeAttribute('data-fresh')} style={{ width: GROWTH_SIZE.w * px, height: GROWTH_SIZE.h * px }} />
})
