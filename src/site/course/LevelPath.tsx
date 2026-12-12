import { useMemo } from 'react'

/**
 * One level of the course page: the lessons on a winding path of pressable medallions,
 * ending in the level's trophy. Taken from the original's course page (DECISIONS N56).
 * The first press on a lesson chooses it (the dock below names it), a second press opens it.
 */

/** How far a lesson has come, from the course's progress. */
export type PathLessonState = 'finished' | 'in-progress' | 'next' | 'not-started'

export interface PathLesson {
  id: string
  name: string
  /** 1-based number across the whole course. */
  number: number
}

export interface CourseLevel {
  number: number
  lessons: PathLesson[]
}

/** Lessons per level until a course says its own levels. */
export const LESSONS_PER_LEVEL = 4

export function groupIntoLevels(lessons: readonly { id: string; name: string }[]): CourseLevel[] {
  const levels: CourseLevel[] = []
  lessons.forEach((lesson, index) => {
    const levelIndex = Math.floor(index / LESSONS_PER_LEVEL)
    if (!levels[levelIndex]) levels[levelIndex] = { number: levelIndex + 1, lessons: [] }
    levels[levelIndex]!.lessons.push({ id: lesson.id, name: lesson.name, number: index + 1 })
  })
  return levels
}

type Tone = 'done' | 'resumable' | 'active' | 'ready' | 'trophy-done' | 'trophy-locked'
type Glyph = 'done' | 'slope' | 'midpoint' | 'triangle' | 'circle' | 'step' | 'trophy'

const SPOKEN_STATE: Record<PathLessonState, string> = {
  finished: 'finished',
  'in-progress': 'in progress',
  next: 'next',
  'not-started': 'not started',
}

const TONE_OF: Record<PathLessonState, Tone> = {
  finished: 'done',
  'in-progress': 'resumable',
  next: 'active',
  'not-started': 'ready',
}

function glyphFor(lesson: PathLesson, state: PathLessonState): Glyph {
  if (state === 'finished') return 'done'
  const name = lesson.name.toLowerCase()
  if (/slope|steep|speed|rate|line/.test(name)) return 'slope'
  if (/mid|half|average/.test(name)) return 'midpoint'
  if (/triangle|angle|proof|shape/.test(name)) return 'triangle'
  if (/circle|distance|orbit|turn|round|cycle/.test(name)) return 'circle'
  return 'step'
}

function MedallionGlyph({ kind }: { kind: Glyph }) {
  switch (kind) {
    case 'done':
      return (
        <path
          d="M 35 43 L 44 52 L 62 33"
          fill="none"
          stroke="currentColor"
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )
    case 'slope':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 33 52 L 61 32" />
          <path d="M 38 52 L 56 52 L 56 38" strokeOpacity="0.65" strokeDasharray="3.2 3.2" strokeWidth="2.4" />
          <circle cx="35" cy="50.5" r="3" fill="currentColor" stroke="none" />
          <circle cx="59" cy="33.5" r="3" fill="currentColor" stroke="none" />
        </g>
      )
    case 'midpoint':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round">
          <line x1="33" y1="50" x2="63" y2="34" />
          <circle cx="33" cy="50" r="3.1" fill="currentColor" stroke="none" />
          <circle cx="63" cy="34" r="3.1" fill="currentColor" stroke="none" />
          <circle cx="48" cy="42" r="5" fill="var(--med-face)" stroke="currentColor" strokeWidth="3" />
        </g>
      )
    case 'triangle':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 48 29 L 33 53 L 63 53 Z" />
          <line x1="48" y1="29" x2="48" y2="53" strokeDasharray="3 3" strokeWidth="2.4" strokeOpacity="0.8" />
        </g>
      )
    case 'circle':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
          <circle cx="48" cy="42" r="12.5" />
          <line x1="48" y1="42" x2="58" y2="35" />
          <circle cx="48" cy="42" r="2.8" fill="currentColor" stroke="none" />
        </g>
      )
    case 'trophy':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 39 32 H 57 V 41 C 57 46 53 49.5 48 49.5 C 43 49.5 39 46 39 41 Z" />
          <path d="M 39 34 H 34.5 C 34.5 39 36.2 41.5 39 41.5" />
          <path d="M 57 34 H 61.5 C 61.5 39 59.8 41.5 57 41.5" />
          <path d="M 48 49.5 V 54.5 M 42 54.5 H 54" />
        </g>
      )
    default:
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="36" y="31" width="24" height="22" rx="4" />
          <line x1="36" y1="42" x2="60" y2="42" strokeOpacity="0.6" />
          <line x1="48" y1="31" x2="48" y2="53" strokeOpacity="0.6" />
        </g>
      )
  }
}

/** A pressable medallion: a disc on a short pedestal, its face coloured by how far the lesson has come. */
function Medallion({ tone, glyph, selected }: { tone: Tone; glyph: Glyph; selected: boolean }) {
  return (
    <span className={`sx-path-medallion is-${tone}${selected ? ' is-selected' : ''}`}>
      <svg width={88} height={80} viewBox="0 0 96 86" fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
        <ellipse cx="48" cy="73" rx="28" ry="6" fill="var(--med-shadow)" />
        {(selected || tone === 'active') && (
          <ellipse className="sx-path-med-halo" cx="48" cy="46" rx="43.5" ry="34.5" fill="none" strokeWidth="3.2" />
        )}
        <path d="M 12 42 L 12 51 A 36 28 0 0 0 84 51 L 84 42 Z" fill="var(--med-base)" />
        <ellipse cx="48" cy="51" rx="36" ry="28" fill="var(--med-base)" />
        <g className="sx-path-med-cap">
          <ellipse cx="48" cy="42" rx="36" ry="28" fill="var(--med-face)" stroke="var(--med-rim)" strokeWidth="2.2" />
          <path d="M 21 34 A 31 23 0 0 1 75 34" fill="none" stroke="var(--med-sheen)" strokeWidth="2.2" strokeLinecap="round" />
          <g className="sx-path-med-glyph">
            <MedallionGlyph kind={glyph} />
          </g>
        </g>
      </svg>
    </span>
  )
}

interface PlacedNode {
  id: string
  x: number
  y: number
  caption: string
  label: string
  tone: Tone
  glyph: Glyph
  isTrophy: boolean
  /** Outer side of the curve, so the name sits clear of the line. */
  side: 'left' | 'right'
}

function labelSide(index: number, count: number, flip: number): 'left' | 'right' {
  if (count <= 1) return 'right'
  const offset = WINDING_OFFSETS[index % WINDING_OFFSETS.length]! * flip
  if (offset > 0) return 'right'
  if (offset < 0) return 'left'
  const next = WINDING_OFFSETS[(index + 1) % WINDING_OFFSETS.length]! * flip
  if (next > 0) return 'left'
  if (next < 0) return 'right'
  return 'right'
}

function curve(x1: number, y1: number, x2: number, y2: number): string {
  const midY = (y1 + y2) * 0.5
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

const STAGE_WIDTH = 420
const WINDING_OFFSETS = [0, 58, 0, -58]

export interface LevelPathProps {
  level: CourseLevel
  stateOf: (lessonId: string) => PathLessonState
  selectedId: string | null
  onSelect: (lessonId: string) => void
  onOpen: (lessonId: string) => void
}

export function LevelPath({ level, stateOf, selectedId, onSelect, onOpen }: LevelPathProps) {
  const layout = useMemo(() => {
    const center = STAGE_WIDTH / 2
    const flip = level.number % 2 === 1 ? 1 : -1
    const nodes: PlacedNode[] = []
    const curves: { id: string; d: string; done: boolean }[] = []
    let cursorY = 58
    type Point = { x: number; y: number; done: boolean }
    let previous = null as Point | null

    level.lessons.forEach((lesson, index) => {
      const state = stateOf(lesson.id)
      const offset = level.lessons.length <= 1 ? 0 : WINDING_OFFSETS[index % WINDING_OFFSETS.length]! * flip
      const x = center + offset
      const y = cursorY
      cursorY += 132
      const reached = state !== 'not-started'
      nodes.push({
        id: lesson.id,
        x,
        y,
        caption: lesson.name,
        label: `Lesson ${lesson.number}, ${lesson.name}, ${SPOKEN_STATE[state]}`,
        tone: TONE_OF[state],
        glyph: glyphFor(lesson, state),
        isTrophy: false,
        side: labelSide(index, level.lessons.length, flip),
      })
      if (previous) curves.push({ id: `to-${lesson.id}`, d: curve(previous.x, previous.y, x, y), done: previous.done && reached })
      previous = { x, y, done: state === 'finished' || state === 'in-progress' }
    })

    if (level.lessons.length >= 2) {
      const allDone = level.lessons.every(lesson => stateOf(lesson.id) === 'finished')
      const y = cursorY + 4
      cursorY += 116
      const last = previous as Point | null
      if (last) curves.push({ id: `to-trophy-${level.number}`, d: curve(last.x, last.y, center, y), done: allDone })
      nodes.push({
        id: `trophy-level-${level.number}`,
        x: center,
        y,
        caption: allDone ? 'Level Done' : `Level ${level.number} Goal`,
        label: allDone
          ? `Level ${level.number} is done`
          : `Level ${level.number} goal: finish its ${level.lessons.length} lessons`,
        tone: allDone ? 'trophy-done' : 'trophy-locked',
        glyph: 'trophy',
        isTrophy: true,
        side: (previous && previous.x > center ? 'left' : 'right'),
      })
    }

    return { height: Math.max(160, cursorY + 12), nodes, curves }
  }, [level, stateOf])

  return (
    <div className="sx-path-journey-stage" style={{ height: layout.height }} data-testid={`course-level-${level.number}`}>
      <svg
        className="sx-path-journey-svg"
        width={STAGE_WIDTH}
        height={layout.height}
        viewBox={`0 0 ${STAGE_WIDTH} ${layout.height}`}
        preserveAspectRatio="none"
        fill="none"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        {layout.curves.map(item => (
          <path
            key={item.id}
            d={item.d}
            vectorEffect="non-scaling-stroke"
            className={`sx-path-journey-curve is-main${item.done ? ' is-done' : ''}`}
          />
        ))}
      </svg>

      {layout.nodes.map(node => {
        const selected = selectedId === node.id
        return (
          <div
            key={node.id}
            className={`sx-path-journey-node-wrap is-main${selected ? ' is-open' : ''}`}
            data-side={node.side}
            style={{ left: `${(node.x / STAGE_WIDTH) * 100}%`, top: node.y }}
          >
            <button
              type="button"
              className={`sx-path-node-btn${selected ? ' is-selected' : ''}`}
              aria-pressed={node.isTrophy ? undefined : selected}
              aria-label={node.label}
              data-testid={node.isTrophy ? `course-level-goal-${level.number}` : `course-lesson-${node.id}`}
              data-mark={node.isTrophy ? undefined : stateOf(node.id)}
              onClick={event => {
                event.stopPropagation()
                if (node.isTrophy) {
                  const next = level.lessons.find(lesson => stateOf(lesson.id) !== 'finished') ?? level.lessons[0]
                  if (next) onSelect(next.id)
                  return
                }
                onOpen(node.id)
              }}
            >
              <Medallion tone={node.tone} glyph={node.glyph} selected={selected} />
            </button>
            <span className={`sx-path-node-caption is-main${node.tone === 'trophy-locked' ? ' is-muted' : ''}`}>
              {node.caption}
            </span>
          </div>
        )
      })}
    </div>
  )
}
