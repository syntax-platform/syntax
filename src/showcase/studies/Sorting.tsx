import { useMemo, useRef, useState } from 'react'
import { Key } from '../../site/ui/key'
import { insertionSteps, quickSteps, type SortStep } from './rules'
import { Foot, Stage, useFrames } from './Scene'

const ROW = [9, 4, 14, 1, 11, 6, 16, 3, 12, 8, 2, 15, 5, 13, 7, 10]
const REVERSED = [...ROW].sort((a, b) => b - a)
const PACE = 0.12

function Lane({ name, step, moves, done, colour }: { name: string; step: SortStep; moves: number; done: boolean; colour: string }) {
  return (
    <div className="sx-study-lane" data-done={done || undefined}>
      <p><b>{name}</b><span>{moves} {moves === 1 ? 'swap' : 'swaps'}</span></p>
      <div aria-hidden="true">
        {[...step.row].sort((a, b) => a - b).map(size => {
          const at = step.row.indexOf(size)
          return <i key={size} data-touched={step.touching.includes(at) || undefined} style={{ transform: `translateX(${at * 100}%)`, ['--size' as string]: size / 16, ['--bar' as string]: colour }} />
        })}
      </div>
    </div>
  )
}

export function Sorting() {
  const stage = useRef<HTMLDivElement>(null)
  const [row, setRow] = useState(ROW)
  const [at, setAt] = useState(0)
  const [racing, setRacing] = useState(false)
  const wait = useRef(0)
  const quick = useMemo(() => quickSteps(row), [row])
  const insertion = useMemo(() => insertionSteps(row), [row])
  const end = Math.max(quick.length, insertion.length) - 1
  const over = at >= end
  useFrames(stage, seconds => {
    wait.current += seconds
    if (wait.current < PACE) return
    wait.current = 0
    setAt(now => Math.min(end, now + 1))
    if (at + 1 >= end) setRacing(false)
  }, racing)
  const restart = (next: number[]) => {
    setRow(next)
    setAt(0)
    setRacing(false)
  }
  const [q, i] = [Math.min(at, quick.length - 1), Math.min(at, insertion.length - 1)]
  const say = over ? `Quick sort needed ${quick.length - 1} swaps. Insertion sort needed ${insertion.length - 1}.` : racing ? 'One swap each, turn by turn.' : 'The same bars, two ways of sorting them. Which will need fewer swaps?'
  return (
    <>
      <Stage label="Two ways of sorting the same bars" stageRef={stage}>
        <div className="sx-study-race">
          <Lane name="Quick Sort" step={quick[q]!} moves={q} done={q === quick.length - 1} colour="#2f62ee" />
          <Lane name="Insertion Sort" step={insertion[i]!} moves={i} done={i === insertion.length - 1} colour="#e0603f" />
        </div>
      </Stage>
      <Foot say={say} done={over}>
        <Key size="small" width="words" tone="quiet" onClick={() => restart(row === ROW ? REVERSED : ROW)}>{row === ROW ? 'Try Backwards' : 'Try Mixed Up'}</Key>
        <Key size="small" width="words" onClick={() => {
          if (over) setAt(0)
          setRacing(!racing)
        }}>{racing ? 'Pause' : over ? 'Race Again' : at ? 'Go On' : 'Start the Race'}</Key>
      </Foot>
    </>
  )
}
