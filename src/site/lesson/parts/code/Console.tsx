// A program and what it prints, as one thing: the program on paper, and the output that comes out from under it when it
// runs. It only shows what it is given. RunCode.tsx and ProgramView.tsx decide what that is.
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react'
import { aroundHoles, holeOptions, type RunCodeInput, type RunCodePut } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import type { CodeLanguage } from '@syntax-platform/course/parts/core/code'
import { useReader } from './CodeView'
import { linesOf, lettersIn } from './lines'
import { usePhone } from '../../../ui/useMedia'
import type { Held, Turns } from './replay'
import './code.css'
import './console.css'

const OPENS = { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' }

/** There is no output before the program has run. Then it slides out from under it, and what stands below moves with it. */
export function Console({ output, children }: { output?: ReactNode; children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null)
  const was = useRef(!!output)
  useLayoutEffect(() => {
    const opened = !!output && !was.current
    was.current = !!output
    const el = place.current
    if (!opened || !el?.animate || prefersReducedMotion()) return
    el.firstElementChild!.animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], OPENS)
    const figure = el.closest('.sx-page-figure, .sx-page-read')
    for (let next = figure?.nextElementSibling; next; next = next.nextElementSibling) {
      if (next.getBoundingClientRect().top >= figure!.getBoundingClientRect().bottom) next.animate([{ transform: `translateY(${-el.offsetHeight}px)` }, { transform: 'none' }], OPENS)
    }
  })
  return (
    <div className="sx-console">
      <div className="sx-console-body">{children}</div>
      {output ? <div ref={place} className="sx-output-place">{output}</div> : null}
    </div>
  )
}

/** The first line that is not what it should be, or Infinity where all are. */
export const apart = (lines: string[], wanted: string[]) => {
  const at = Array.from({ length: Math.max(lines.length, wanted.length) }).findIndex((_, i) => lines[i] !== wanted[i])
  return at < 0 ? Infinity : at
}

interface OutputProps {
  printed: string[]
  /** What it should have printed, once the program is over. Only the first line that is off is marked. */
  wanted?: string[] | null
  /** Said in place of what was printed. */
  said?: string | null
  onLine?: (line: number) => void
  /** How many lines there will be, so that it opens once and never grows. */
  rows?: number
  /** One short line, which a phone puts beside the word Output. */
  level?: boolean
  /** What its loop changes, run by run. */
  turns?: ReactNode
  children?: ReactNode
}

export function Output({ printed, wanted = null, said, onLine, rows = 1, level, turns, children }: OutputProps) {
  const screen = useRef<HTMLOListElement>(null)
  const off = wanted ? apart(printed, wanted) : Infinity
  const never = !!wanted && off === printed.length && off < wanted.length
  useLayoutEffect(() => {
    const el = screen.current!
    const line = off < Infinity ? el.children[off] as HTMLElement | undefined : null
    // Whole lines, with the one that is off among them.
    const over = line ? Math.floor((el.clientHeight / line.offsetHeight - 1) / 2) : 0
    el.scrollTop = line ? line.offsetTop - over * line.offsetHeight : el.scrollHeight
  }, [printed.length, off])
  return (
    <div className="sx-output" data-level={level || undefined} role="group" aria-label="Output">
      <div className="sx-output-head"><p aria-hidden="true">Output</p>{children}</div>
      <ol ref={screen} className="sx-output-screen" style={{ '--rows': Math.max(1, rows) } as CSSProperties}>
        {said ? <li className="sx-output-said">{said}</li> : null}
        {printed.map((line, i) => (
          <li key={i} data-off={i === off || undefined}>
            {onLine ? <button type="button" aria-label={`${line}. Go to where it was printed`} onClick={() => onLine(i)}>{line || ' '}</button> : line || ' '}
          </li>
        ))}
        {never ? <li data-never><span className="sx-sr">Never printed</span></li> : null}
      </ol>
      {turns}
    </div>
  )
}

const MOST_RUNS = 6
/** What each name holds after each run of the loop. It fills as the program plays, and a run can be gone to. */
export function TurnTable({ turns: { ends, names }, at, onGo }: { turns: Turns; at: number; onGo?: (frame: number) => void }) {
  const last = ends.length - 1
  const runs: (number | null)[] = last < MOST_RUNS ? ends.map((_, i) => i) : [0, 1, 2, null, last - 1, last]
  const now = ends.findIndex(end => at <= end)
  return (
    <div className="sx-turns">
      <table>
        <thead>
          <tr>
            <th scope="row">Run</th>
            {runs.map((run, i) => run === null ? <td key={i}>…</td> : (
              <th key={i} scope="col" data-now={run === now || undefined}>{onGo ? <button type="button" aria-label={`Go to the end of run ${run + 1}`} onClick={() => onGo(ends[run]!)}>{run + 1}</button> : run + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {names.map(({ name, values }) => (
            <tr key={name}>
              <th scope="row"><code>{name}</code></th>
              {runs.map((run, i) => <td key={i} data-now={(run !== null && run === now) || undefined}>{run === null ? '…' : <span data-coming={at < ends[run]! || undefined}>{values[run]}</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Once it has run: to see it again, and where its lines are gone through by hand, which one it is at. */
export function Again({ off, onRun, place, back, on, onGo }: { off: boolean; onRun(): void; place?: string; back?: boolean; on?: boolean; onGo?(by: 1 | -1): void }) {
  return (
    <div className="sx-output-tools">
      {onGo ? (
        <>
          <span>{off ? '' : place}</span>
          <Tool label="Line Before" id="run-back" off={off || !back} onPress={() => onGo(-1)}><ChevronLeft /></Tool>
          <Tool label="Next Line" id="run-on" off={off || !on} onPress={() => onGo(1)}><ChevronRight /></Tool>
        </>
      ) : null}
      <Tool label="Run Again" id="run-again" off={off} onPress={onRun}><RotateCcw /></Tool>
    </div>
  )
}

function Tool({ label, id, off, onPress, children }: { label: string; id: string; off: boolean; onPress(): void; children: ReactNode }) {
  return <button type="button" className="sx-output-tool" aria-label={label} data-testid={id} aria-disabled={off} onClick={() => { if (!off) onPress() }}>{children}</button>
}

/** How many lines it has, for how large they are and how many of the output have room under them. */
export const sized = (code: string) => ({ '--count': code.trimEnd().split('\n').length }) as CSSProperties

interface ProgramProps {
  input: Pick<RunCodeInput, 'code' | 'holes'> & { language: CodeLanguage }
  put: RunCodePut
  /** The hole that is being filled. */
  hole?: number | null
  mark?: string | null
  running?: boolean
  line?: number | null
  /** The lines the light lies over, where it is not one. */
  band?: [number, number] | null
  /** What stands beside a line: the value it has set. */
  beside?: Record<number, Held>
  /** Values will come to stand beside its lines, so there is room for them from the start. */
  tells?: boolean
  /** Lines that are spoken of, in a program that is only read. */
  about?: readonly number[]
  onHole?: (hole: number) => void
}

export function Program({ input, put, hole = null, mark = null, running, line, band, beside, tells, about, onHole }: ProgramProps) {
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
  const long = lettersIn(lines, at => wide[at]!)
  const phone = usePhone()
  const setting = useMemo(() => (tells ? input.code.split('\n').flatMap(text => { const name = SETS.exec(text); return name ? [{ long: text.length, name: (name[1] ?? name[2])!.length }] : [] }) : []), [input.code, tells])
  // They stand in one column, close to the longest line that sets one. A phone has no room for the name again.
  const from = Math.max(0, ...setting.map(one => one.long)) + 3
  const letters = Math.max(long, setting.length ? from + (phone ? 3 : Math.max(...setting.map(one => one.name)) + 7) : 0)
  return (
    <div className="sx-program" style={{ '--letters': letters, '--from': setting.length && !phone ? from : undefined } as CSSProperties} role="group" aria-label="The program" data-read={about ? '' : undefined} data-running={running || undefined}>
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
            {beside?.[number] ? <span className="sx-program-held" aria-hidden="true">{!tells || !phone ? `${beside[number].name} = ` : ''}{beside[number].value}</span> : null}
          </div>
        )
      })}
    </div>
  )
}

/** A line that gives a name its value. */
const SETS = /^\s*(?:for\s+(\w+)|(\w+)\s*(?:[-+*/%]|\/\/)?=(?!=))/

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
