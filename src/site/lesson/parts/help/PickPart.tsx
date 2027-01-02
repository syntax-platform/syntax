// Help that is pressed on the picture: the parts it asks about light up, each with a number, and the learner presses one.
// It lies over the page and moves nothing on it, so the learner's own answer stays as they left it.
import { useLayoutEffect, useState, type PointerEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import type { PageDoc, PageHelp } from '@syntax-platform/course'
import { pointsTo } from '@syntax-platform/course/aloud'
import { logWarn } from '../../../core/log'
import { spotOf, type Spot } from '../../robot/pointing'
import './pickPart.css'

type At = { x: number; y: number }
interface Laid { spot: Spot; tag: At }
/** A number stands so far from a small part, and a press this near to a part is meant for it. */
const [BESIDE, NEAR] = [22, 34]
const TAG = 15

const middleOf = ({ x, y, w, h }: Spot['box']): At => ({ x: x + w / 2, y: y + h / 2 })
const away = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y)
/** How far a place is from a part. */
export function farFrom({ box, along }: Spot, at: At): number {
  if (along) return Math.min(...along.map(one => away(one, at)))
  return Math.hypot(Math.max(box.x - at.x, 0, at.x - box.x - box.w), Math.max(box.y - at.y, 0, at.y - box.y - box.h))
}
/** On a line the number stands where the other parts are farthest. Beside anything else. */
export function tagFor(spot: Spot, others: readonly Spot[], wide: number): At {
  const { along, box } = spot
  if (along) {
    const inner = along.slice(Math.floor(along.length * 0.12), Math.ceil(along.length * 0.88))
    const room = (at: At) => Math.min(120, ...others.map(other => farFrom(other, at)))
    return inner.reduce((best, at) => (room(at) > room(best) ? at : best), inner[0] ?? along[0]!)
  }
  const { x, y } = middleOf(box)
  if (box.w < 30) return { x: x + BESIDE, y: y - BESIDE }
  return { x: Math.min(wide - TAG, box.x + box.w + BESIDE), y }
}

export interface PickPartProps {
  lesson: RefObject<HTMLElement | null>
  page: PageDoc
  pick: NonNullable<PageHelp['pick']>
  /** The ones pressed so far, the last one last. */
  tried: readonly number[]
  /** The learner's answer: what it draws may have moved. */
  answer: unknown
  onPress: (at: number) => void
}
export function PickPart({ lesson, page, pick, tried, answer, onPress }: PickPartProps) {
  const [laid, setLaid] = useState<{ on: HTMLElement; parts: Laid[]; pictures: Spot['box'][] } | null>(null)
  useLayoutEffect(() => {
    const on = lesson.current?.querySelector<HTMLElement>('[data-stand=here] .sx-lesson-page')
    if (!on) return
    const lays = () => {
      const from = on.getBoundingClientRect()
      const spots = pick.flatMap(({ on: name }) => { const at = pointsTo(page, name), spot = at && spotOf(on, from, at); return spot ? [spot] : [] })
      if (spots.length < pick.length) {
        logWarn('lesson', 'lesson.part_missing', 'A part to press is not on the page.', { pageId: page.id, kind: page.kind })
        return setLaid(null)
      }
      const pictures = [...on.querySelectorAll('[data-picture], .sx-code-panel')].map(one => one.getBoundingClientRect()).map(({ left, top, width, height }) => ({ x: left - from.left, y: top - from.top, w: width, h: height }))
      setLaid({ on, parts: spots.map((spot, n) => ({ spot, tag: tagFor(spot, spots.filter((_, other) => other !== n), from.width) })), pictures })
    }
    lays()
    const sized = new ResizeObserver(lays)
    sized.observe(on)
    return () => sized.disconnect()
  }, [lesson, page, pick, answer])
  if (!laid) return null

  const right = pick.findIndex(({ say }) => !say), found = tried.includes(right)
  const pressed = ({ clientX, clientY }: PointerEvent) => {
    const from = laid.on.getBoundingClientRect(), at = { x: clientX - from.left, y: clientY - from.top }
    const near = laid.parts.map(({ spot }, n) => ({ n, far: farFrom(spot, at) })).filter(({ n, far }) => far <= NEAR && !tried.includes(n)).sort((a, b) => a.far - b.far)[0]
    if (near) onPress(near.n)
  }
  return createPortal(
    <div className="sx-help-parts" role="group" aria-label="Press One of These" data-testid="help-parts" data-found={found || undefined}>
      {found ? null : laid.pictures.map((box, n) => <div key={n} className="sx-help-sheet" style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} onPointerDown={pressed} />)}
      <svg aria-hidden="true">
        {laid.parts.map(({ spot: { box, along } }, n) => {
          const state = { 'data-gone': (found ? n !== right : tried.includes(n)) || undefined, 'data-right': (found && n === right) || undefined }
          return along
            ? <polyline key={n} className="sx-help-line" {...state} points={along.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} />
            : <rect key={n} className="sx-help-box" {...state} x={box.x - 5} y={box.y - 3} width={box.w + 10} height={box.h + 6} rx={box.w < 30 ? 14 : 7} />
        })}
      </svg>
      {laid.parts.map(({ tag }, n) => (
        <button key={n} type="button" className="sx-help-tag" style={{ left: tag.x, top: tag.y }} aria-label={`${n + 1}, ${pick[n]!.on}`} disabled={found || tried.includes(n)} data-right={(found && n === right) || undefined} onClick={() => onPress(n)}>
          <span>{found && n === right ? <Check strokeWidth={3.4} aria-hidden="true" /> : n + 1}</span>
        </button>
      ))}
    </div>, laid.on)
}
