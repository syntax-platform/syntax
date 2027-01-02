// A worked example: one line of maths for each move and why beside it. The moves come one at a time.
import { useEffect, useRef } from 'react'
import { movesOf, stepOf } from '@syntax-platform/course/parts/core/steps'
import type { PageContext } from '../../../course/pageTypes'
import { LessonWords } from './LessonWords'
import { Steps } from './Steps'
import { useComing } from './useComing'
import { goesDown } from '../../screen/moves'

/** The lines under each other, and the words between them. Each knows the move it comes with. */
function blocksOf(moves: readonly string[]) {
  const blocks: { at: number; words?: string; steps?: string[] }[] = []
  const say = (at: number, lines: string[]) => { if (lines.join('').trim()) blocks.push({ at, words: lines.join('\n') }) }
  moves.forEach((move, at) => {
    const lines = move.split('\n')
    const sum = lines.reduce((last, line, i) => (stepOf(line) ? i : last), 0)
    say(at, lines.slice(0, sum))
    const last = blocks.at(-1)
    if (last?.steps) last.steps.push(lines[sum]!)
    else blocks.push({ at, steps: [lines[sum]!] })
    say(at, lines.slice(sum + 1))
  })
  return blocks
}

export function Worked({ text, onTurn }: { text: string; onTurn?: PageContext['onTurn'] }) {
  const moves = movesOf(text)!
  const { there, came } = useComing({ key: text, total: moves.length, onTurn })
  const moveOf = (at: number) => {
    if (at >= there) return 'later'
    if (came === null && there === moves.length) return undefined
    return at >= (came ?? 0) ? 'now' : 'past'
  }
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const stage = came !== null ? root.current?.closest('.sx-lesson-stage') : null
    const newest = [...root.current?.querySelectorAll('[data-move="now"] > :not(.sx-page-said)') ?? []].at(-1)
    if (stage && newest) goesDown(stage, newest.getBoundingClientRect().bottom - stage.getBoundingClientRect().bottom + 24)
  }, [came])
  return (
    <div ref={root} className="sx-worked">
      {blocksOf(moves).map(({ at, words, steps }) => (steps
        ? <Steps key={`sum ${at}`} text={steps.join('\n')} moveOf={step => moveOf(at + step)} />
        : <div key={words} data-move={moveOf(at)}><LessonWords text={words!} /></div>))}
      <div className="sx-sr" role="status">{came !== null ? <LessonWords text={moves.slice(came, there).join('\n')} /> : null}</div>
    </div>
  )
}
