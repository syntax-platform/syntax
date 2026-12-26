// The console: what a program prints, the program with its holes, and the keys that fill them, as one thing.
// It only shows what it is given. RunCode.tsx and ProgramView.tsx decide what that is.
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Delete, Play, X } from 'lucide-react'
import { aroundHoles, holeOptions, type RunCodeInput, type RunCodePut } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useReader } from './CodeView'
import { linesOf, lettersIn } from './lines'
import type { Held } from './replay'
import './code.css'
import './console.css'

/** The output opens above, and the program slides down off it. It is laid out once and only moved after that. */
export function Console({ output, keys, children }: { output?: ReactNode; keys?: ReactNode; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const stood = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = body.current!
    const [was, top] = [stood.current, el.offsetTop]
    stood.current = top
    if (was === null || was === top || prefersReducedMotion() || !el.animate) return
    el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)' })
  })
  return (
    <div className="sx-console">
      {output}
      <div ref={body} className="sx-console-body" data-keys={!!keys || undefined}>
        {children}
        {keys ? <div className="sx-console-keys">{keys}</div> : null}
      </div>
    </div>
  )
}

/** The first line that is not what it should be, or Infinity where all are. */
export const apart = (lines: string[], wanted: string[]) => {
  const at = Array.from({ length: Math.max(lines.length, wanted.length) }).findIndex((_, i) => lines[i] !== wanted[i])
  return at < 0 ? Infinity : at
}

interface OutputProps {
  open: boolean
  printed: string[]
  /** What it should have printed, once the program is over. Only the first line that is off is marked. */
  wanted?: string[] | null
  /** Said on the screen in place of what was printed. */
  said?: string | null
  onLine?: (line: number) => void
  /** How many lines it has room for. Left out where a learner's own program may print any number. */
  rows?: number
  action?: ReactNode
}

export function Output({ open, printed, wanted = null, said, onLine, rows, action }: OutputProps) {
  const screen = useRef<HTMLOListElement>(null)
  const off = wanted ? apart(printed, wanted) : Infinity
  const never = !!wanted && off === printed.length && off < wanted.length
  useLayoutEffect(() => {
    const el = screen.current
    if (!el) return
    const line = off < Infinity ? el.children[off] as HTMLElement | undefined : null
    // Whole lines, with the one that is off among them.
    const over = line ? Math.floor((el.clientHeight / line.offsetHeight - 1) / 2) : 0
    el.scrollTop = line ? line.offsetTop - parseFloat(getComputedStyle(el).paddingTop) - over * line.offsetHeight : el.scrollHeight
  }, [printed.length, off, open])
  return (
    <div className="sx-output" role="group" aria-label="The screen" data-open={open || undefined}>
      <p className="sx-output-name" aria-hidden="true">Output</p>
      {action}
      {open ? (
        <ol ref={screen} className="sx-output-screen" style={rows ? { '--rows': Math.min(5, Math.max(1, rows)) } as CSSProperties : undefined}>
          {said ? <li className="sx-output-said">{said}</li> : null}
          {printed.map((line, i) => (
            <li key={i} data-off={i === off || undefined}>
              {onLine ? <button type="button" aria-label={`${line}. Go to where it was printed`} onClick={() => onLine(i)}>{line || ' '}</button> : line || ' '}
            </li>
          ))}
          {never ? <li data-never><span className="sx-sr">Never printed</span></li> : null}
        </ol>
      ) : null}
    </div>
  )
}

interface ProgramProps {
  input: Pick<RunCodeInput, 'language' | 'code' | 'holes'>
  put: RunCodePut
  /** The hole that is being filled. */
  hole?: number | null
  mark?: string | null
  running?: boolean
  line?: number | null
  /** The lines the light lies over, where it is not one. */
  band?: [number, number] | null
  /** What the lit line has just set. */
  held?: Held
  /** Lines that are spoken of, in a program that is only read. */
  about?: readonly number[]
  onHole?: (hole: number) => void
}

export function Program({ input, put, hole = null, mark = null, running, line, band, held, about, onHole }: ProgramProps) {
  const read = useReader(input.language)
  const lines = useMemo(() => {
    let code = ''
    const marks = aroundHoles(input.code).flatMap((piece, index) => {
      const from = code.length + piece.length
      code += piece + (input.holes[index]?.answer ?? '')
      return index < input.holes.length ? [{ index, from, to: code.length }] : []
    })
    return linesOf(code, read?.(code) ?? [], marks)
  }, [input, read])
  const wide = useMemo(() => input.holes.map(hole => Math.max(...holeOptions(hole).map(says => says.length))), [input])
  return (
    <div className="sx-program" style={{ '--letters': lettersIn(lines, at => wide[at]!) } as CSSProperties} role="group" aria-label="The program" data-read={about ? '' : undefined} data-running={running || undefined}>
      {lines.map(({ number, indent, runs, empty }) => {
        const looks = runs.flatMap(run => (run.mark === undefined ? [] : [lookOf(input, put, run.mark, mark)]))
        const look = looks.includes('again') ? 'again' : looks[0]
        const lit = band ? number >= band[0] && number <= band[1] : number === line || !!about?.includes(number)
        return (
          <div key={number} className="sx-run-line" data-lit={lit || undefined} data-here={number === line || undefined} style={{ paddingLeft: `calc(var(--gutter) + ${indent}ch)` }}>
            <span className="sx-program-number" aria-hidden="true" data-look={look}>{number === line && !band ? <i /> : look === 'again' ? <X /> : look ? <Check /> : number}</span>
            <code>
              {runs.map((run, i) => run.mark === undefined
                ? run.bits.map((bit, j) => <span key={`${i}-${j}`} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)
                : <Hole key={i} at={run.mark} wide={wide[run.mark]!} put={put[run.mark] ?? null} open={hole === run.mark} look={lookOf(input, put, run.mark, mark)} onPress={onHole} />)}
              {empty ? '\n' : null}
            </code>
            {held && number === line ? <span className="sx-program-held" aria-hidden="true">{held.name} = {held.value}</span> : null}
          </div>
        )
      })}
    </div>
  )
}

const lookOf = (input: ProgramProps['input'], put: RunCodePut, at: number, mark: string | null) =>
  !mark ? undefined : mark === 'revealed' ? 'shown' : put[at] === input.holes[at]!.answer ? 'right' : 'again'

function Hole({ at, wide, put, open, look, onPress }: { at: number; /** The letters of its longest answer. */ wide: number; put: string | null; open: boolean; look?: string; onPress?: (hole: number) => void }) {
  return (
    <button type="button" className="sx-hole" style={{ '--wide': wide } as CSSProperties} data-open={open || undefined} data-look={look} disabled={!onPress} data-testid={`run-hole-${at + 1}`}
      aria-label={`Hole ${at + 1}, ${put ?? 'empty'}${look === 'again' ? ', not this one' : look ? ', right' : ''}`} onClick={() => onPress?.(at)}>
      {put}
    </button>
  )
}

interface AnswerKeysProps {
  holes: RunCodeInput['holes']
  put: RunCodePut
  hole: number | null
  onHole(hole: number): void
  onFill(hole: number, says: string | null): void
}

/** The answers of the hole that is open, and at the end what takes one out and goes from hole to hole. */
export function AnswerKeys({ holes, put, hole, onHole, onFill }: AnswerKeysProps) {
  const options = hole === null ? [] : holeOptions(holes[hole]!)
  const picked = hole === null ? null : put[hole] ?? null
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!by) return
    event.preventDefault()
    const all = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')]
    all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]!.focus()
  }
  const stop = Math.max(0, options.indexOf(picked ?? ''))
  return (
    <>
      {options.length ? (
        <div key={hole} className="sx-console-answers" role="radiogroup" aria-label={holes.length > 1 ? `Hole ${hole! + 1}` : 'What goes in the hole'} onKeyDown={onKey}>
          {options.map((says, i) => (
            <button key={says} type="button" role="radio" aria-checked={says === picked} tabIndex={i === stop ? 0 : -1} className="sx-console-key" data-testid={`run-option-${i + 1}`} onClick={() => onFill(hole!, says)}>{says}</button>
          ))}
        </div>
      ) : null}
      <div className="sx-console-tools">
        <Tool label="Take It Out" off={picked === null} onPress={() => onFill(hole!, null)}><Delete /></Tool>
        {holes.length > 1 ? (
          <>
            <Tool label="Hole Before" off={hole === null || hole === 0} onPress={() => onHole(hole! - 1)}><ChevronLeft /></Tool>
            <Tool label="Next Hole" off={hole === null || hole === holes.length - 1} onPress={() => onHole(hole! + 1)}><ChevronRight /></Tool>
          </>
        ) : null}
      </div>
    </>
  )
}

interface RunKeysProps { place: string; moving: boolean; fresh: boolean; back: boolean; on: boolean; onGo(by: 1 | -1): void; onRun(): void }

/** In the place of the answers, from Check on: that it runs, and then to run it again or go through it by hand. */
export function RunKeys({ place, moving, fresh, back, on, onGo, onRun }: RunKeysProps) {
  return (
    <>
      <button type="button" className="sx-console-run" data-testid="run-again" aria-disabled={moving} data-moving={moving || undefined} onClick={onRun}>
        {moving ? null : <Play aria-hidden="true" />}{moving ? 'Running' : fresh ? 'Run It' : 'Run Again'}
      </button>
      {fresh ? null : (
        <>
          <span className="sx-run-place">{moving ? '' : place}</span>
          <Tool label="Line Before" id="run-back" off={moving || !back} onPress={() => onGo(-1)}><ChevronLeft /></Tool>
          <Tool label="Next Line" id="run-on" off={moving || !on} onPress={() => onGo(1)}><ChevronRight /></Tool>
        </>
      )}
    </>
  )
}

function Tool({ label, id, off, onPress, children }: { label: string; id?: string; off: boolean; onPress(): void; children: ReactNode }) {
  return <button type="button" className="sx-console-key sx-console-tool" aria-label={label} data-testid={id} aria-disabled={off} onClick={() => { if (!off) onPress() }}>{children}</button>
}
