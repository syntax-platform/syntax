// The top of a lesson: one piece for each page, and the two moments they move. When a page is won the
// colour runs in, the sign lands and the piece hops once. On Continue the pieces slide to their new
// places and the next one grows. Only transform and opacity move.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { LessonReading, LessonStep, Stage } from '@syntax-platform/course'
import { usePhone } from '../../ui/useMedia'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { afterSizes } from './moves'

type Look = 'todo' | 'now' | 'first' | 'miss' | 'shown'

const WORDS: Record<Look, string> = {
  todo: 'to come', now: 'this page', first: 'right first time', miss: 'right after a miss', shown: 'answer shown, comes back',
}
const TICK = 'M3.5 8.5l3 3L12.5 5'
const TURN = 'M13 8.5a5 5 0 1 1-1.5-4.1M13 2v3.2H9.8'
const OUT = 'cubic-bezier(.2,.8,.2,1)'
const ONE_BAR = 24
/** On a phone a page narrower than this, or a stage, cannot be seen, so the row scrolls instead. */
const LEAST = { page: 26, stage: 18 }
/** About what the name of a stage takes of the bar, and the room between two stages. */
const NAMED = { phone: 84, desk: 156 }
const APART = { phone: 5, desk: 14 }

function lookOf(step: LessonStep): Look {
  return step.state === 'now' || step.outcome === 'none' ? (step.state === 'now' ? 'now' : 'todo') : step.outcome
}

const STAGES: Record<Stage, readonly [name: string, short: string]> = {
  see: ['See It', 'See It'], worked: ['Worked Example', 'Example'], guided: ['Guided Practice', 'Practice'], try: ['Try It Yourself', 'Try It'],
}

/** One piece of the bar: a page, or on a phone a whole stage, with how much of it is done. */
interface Piece { id: string; look: Look; says: string; /** Only on the page that is read, also once it is answered. */ name?: string; share?: number; /** It is looked at again. */ seen?: boolean }

/** Pages of one stage that follow each other. */
function groupsOf(steps: readonly LessonStep[]): LessonStep[][] {
  return steps.reduce<LessonStep[][]>((groups, step, i) => {
    if (i && steps[i - 1]!.stage === step.stage) groups.at(-1)!.push(step)
    else groups.push([step])
    return groups
  }, [])
}

/** A stage looks as its least good page does. */
function stageLook(looks: readonly Look[]): Look {
  if (looks.includes('todo')) return 'todo'
  return looks.includes('shown') ? 'shown' : looks.includes('miss') ? 'miss' : 'first'
}

/** The piece fills: colour from the left, the sign lands, one hop, and a ring leaves it. */
function fill(piece: HTMLElement, won: boolean) {
  const part = (name: string) => piece.querySelector<HTMLElement>(name)
  part('.sx-key-piece-fill')?.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 300, easing: OUT, fill: 'backwards' })
  part('svg')?.animate([{ transform: 'scale(0) rotate(-25deg)' }, { transform: 'scale(1.5)', offset: 0.6 }, { transform: 'none' }],
    { duration: 320, delay: 180, easing: 'ease-out', fill: 'backwards' })
  if (!won) return
  part('.sx-key-piece-body')?.animate([
    { transform: 'none' }, { transform: 'translateY(2px) scale(.94)', offset: 0.2 },
    { transform: 'translateY(-6px) scale(1.16)', offset: 0.55 }, { transform: 'none' },
  ], { duration: 460, delay: 120, easing: 'ease-out' })
  part('.sx-key-piece-ring')?.animate([{ opacity: 0.8, transform: 'none' }, { opacity: 0, transform: 'scale(1.35, 1.9)' }],
    { duration: 420, delay: 340, easing: OUT })
}

interface Place { look: Look; left: number; width: number; height: number }

export const Steps = memo(function Steps({ reading, seen }: { reading: LessonReading; seen?: string | undefined }) {
  const box = useRef<HTMLDivElement>(null)
  const before = useRef<Place[]>([])
  const [width, setWidth] = useState(0)
  const { steps, phase, index, count } = reading
  const phone = usePhone()
  const staged = steps[0]?.stage !== undefined
  const current = phase === 'done' ? undefined : steps[index]
  const bar = count > ONE_BAR && !phone
  const groups = (staged ? groupsOf(steps) : [steps]).map((group): Piece[] => {
    const looks = group.map(lookOf), stage = group[0]?.stage, [name, short] = stage ? STAGES[stage] : []
    const here = !!current && group.includes(current)
    if (staged && phone) return [{ id: group[0]!.id, look: here ? 'now' : stageLook(looks), says: name!, name: here ? short : undefined, share: looks.filter(look => look !== 'now' && look !== 'todo').length / group.length, seen: group.some(step => step.id === seen) }]
    return group.map((step, i) => ({ id: step.id, look: looks[i]!, says: `${name ? `${name}, page` : 'Page'} ${steps.indexOf(step) + 1}, ${WORDS[looks[i]!]}`, name: step === current ? name : undefined, seen: step.id === seen }))
  })
  const pieces = groups.flat(), looks = pieces.map(({ look }) => look)
  const key = looks.join()
  const each = staged ? (width - NAMED[phone ? 'phone' : 'desk'] - groups.length * APART[phone ? 'phone' : 'desk']) / Math.max(1, pieces.length - 1) : width / Math.max(1, count)
  const scrolls = phone && width > 0 && pieces.length > 1 && each < LEAST[staged ? 'stage' : 'page']

  useEffect(() => {
    const el = box.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') {
      setWidth(el.clientWidth)
      return
    }
    const watch = new ResizeObserver(entries => {
      const next = entries[0]?.contentRect.width ?? el.clientWidth
      setWidth(old => (old === next ? old : next))
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const record = () => {
      const pieces = [...el.querySelectorAll<HTMLElement>('.sx-key-piece')]
      // Offsets are the resting places, whatever is still moving.
      return { pieces, now: pieces.map((piece, i): Place => ({ look: looks[i]!, left: piece.offsetLeft, width: piece.offsetWidth, height: piece.offsetHeight })) }
    }
    const was = before.current
    // On first mount, wait for the browser's own layout pass instead of forcing one synchronously.
    if (was.length === 0) {
      const id = requestAnimationFrame(() => { before.current = record().now })
      return () => cancelAnimationFrame(id)
    }
    const { pieces, now } = record()
    before.current = now
    const changed = was.length === now.length && now.some((place, i) => place.look !== was[i]!.look)
    if (!changed || prefersReducedMotion() || !pieces[0]?.animate) return
    afterSizes(() => pieces.forEach((piece, i) => {
      const a = was[i]!
      const b = now[i]!
      if (b.width && (a.left !== b.left || a.width !== b.width)) {
        const grows = b.look === 'now'
        const from = `translateX(${a.left - b.left}px) scale(${a.width / b.width}, ${grows ? a.height / b.height : 1})`
        piece.animate(grows
          ? [{ transform: from }, { transform: 'scale(1.08, 1.12)', offset: 0.65 }, { transform: 'none' }]
          : [{ transform: from }, { transform: 'none' }], { duration: grows ? 380 : 260, easing: OUT })
      }
      if (a.look !== b.look && b.look !== 'now' && b.look !== 'todo') fill(piece, b.look !== 'shown')
    }))
    // The looks are the only thing that starts a move. A new width only moves the places.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width])

  // Where the learner is stands in the middle of a row that scrolls, and the row glides there.
  const shown = useRef(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !scrolls) { shown.current = false; return }
    const at = el.querySelector<HTMLElement>('[data-seen]') ?? el.querySelector<HTMLElement>('[data-look=now]') ?? el.querySelector<HTMLElement>('.sx-key-piece:last-child')
    if (!at) return
    const left = at.offsetLeft + at.offsetWidth / 2 - el.clientWidth / 2
    if (shown.current && !prefersReducedMotion()) el.scrollTo?.({ left, behavior: 'smooth' })
    else el.scrollLeft = left
    shown.current = true
  }, [key, seen, width, scrolls])
  // An end fades for as long as there is more behind it.
  useEffect(() => {
    const el = box.current
    if (!el || !scrolls || typeof IntersectionObserver === 'undefined') return
    const ends = [el.querySelector('.sx-key-piece'), [...el.querySelectorAll('.sx-key-piece')].at(-1)]
    const watch = new IntersectionObserver(seen => {
      for (const { target, intersectionRatio } of seen) el.toggleAttribute(target === ends[0] ? 'data-before' : 'data-after', intersectionRatio < 0.9)
    }, { root: el, threshold: [0, 0.9] })
    for (const end of ends) if (end) watch.observe(end)
    return () => {
      watch.disconnect()
      el.removeAttribute('data-before')
      el.removeAttribute('data-after')
    }
  }, [scrolls, pieces.length])

  const done = reading.mastered.length
  const total = Math.max(1, reading.graded.length)
  const back = steps.filter(step => step.state === 'again').length
  const at = phase === 'done' ? count : Math.min(count, index + 1)
  const said = phase === 'done' ? 'Every page done'
    : `${staged ? `${STAGES[steps[Math.min(index, count - 1)]!.stage!][0]}, page` : 'Page'} ${at} of ${count}${back ? `, ${back} to come back to` : ''}`
  const finished = steps.filter(step => step.state === 'done').length / Math.max(1, count)

  const piece = ({ id, look, says, name, share, seen }: Piece) => (
    <span key={id} className="sx-key-piece" data-look={look} data-named={!!name || undefined} data-seen={seen || undefined} title={says}>
      <span className="sx-key-piece-body">
        {look === 'todo' ? null : (
          <>
            <span className="sx-key-piece-face">
              <span className="sx-key-piece-fill" style={look === 'now' && share !== undefined ? { transform: `scaleX(${share})` } : undefined} />
              {name || look === 'now' ? <b>{name ?? pieces.findIndex(one => one.id === id) + 1}</b> : null}
              {look === 'now' ? null : <svg viewBox="0 0 16 16" aria-hidden="true"><path d={look === 'shown' ? TURN : TICK} /></svg>}
            </span>
            <span className="sx-key-piece-ring" />
          </>
        )}
      </span>
    </span>
  )
  return (
    <div
      ref={box}
      className="sx-key-pieces"
      data-stages={(staged && !bar) || undefined}
      data-size={bar ? 'bar' : scrolls ? 'scrolls' : each && each < 17 ? 'tiny' : each && each < 34 ? 'many' : undefined}
      role="progressbar"
      aria-label="Lesson progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={phase === 'done' ? total : done}
      aria-valuetext={said}
      data-testid="lesson-page-bar"
    >
      {bar ? (
        <>
          <span className="sx-key-groove"><i style={{ transform: `scaleX(${finished})` }} /></span>
          {phase === 'done' ? null : (
            <b className="sx-key-marker" style={{ left: `clamp(18px, ${((at - 0.5) / count) * 100}%, calc(100% - 18px))` }}>{at}</b>
          )}
        </>
      ) : staged ? groups.map(group => <span key={group[0]!.id} className="sx-key-stage">{group.map(piece)}</span>) : pieces.map(piece)}
    </div>
  )
})
