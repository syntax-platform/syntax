// Finish a circuit. Nothing runs while it is being answered: on Check the signal sets off from the inputs, goes through
// one gate after another, and only then is the answer judged. What the gates give comes from the course core.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { gateHoles, gateTiles, logicGatesAnswer, outputShows, signalsOf, type Bit, type GateName, type LogicGatesInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { Question } from '../core/Question'
import { useTiles } from '../core/useTiles'
import { useSheet } from '../plot/useSheet'
import { GateFace } from './GateFace'
import { wiringOf, type Box } from './wiring'
import './gates.css'

/** From one column to the next, and how long of that the signal is on the wire. The rest is the gate's. */
const STEP = 620
const TRAVEL = 400
/** It lies still a moment before the verdict. */
const REST = 420

const at = ({ x, y }: Box) => ({ left: x, top: y })
const wait = (ms: number) => ({ '--wait': `${ms}ms` }) as CSSProperties

export function LogicGatesPage({ input, context }: { input: LogicGatesInput; context: PageContext }) {
  const { answer: { evaluation, value }, beforeCheck } = context
  const id = useId()
  const holes = useMemo(() => gateHoles(input), [input])
  const tiles = useMemo(() => gateTiles(input), [input])
  const revealed = evaluation === 'revealed'
  const spaces = revealed ? logicGatesAnswer(input) : (value as (string | null)[] | undefined) ?? holes.map(() => null)
  const missing = holes[0]!.at
  const [run, setRun] = useState<{ done(): void } | null>(null)

  const [sheetRef, sheet] = useSheet()
  const size = sheet?.text ?? 18
  const circuit = useMemo(() => wiringOf(input, { width: sheet?.width ?? 600, bit: size * 2.4, asked: size * 3, gate: [size * 5.2, size * 3.4], between: size, apart: size * (input.inputs.length > 4 ? 1.2 : 2.2) }), [input, sheet?.width, size])
  const long = circuit.columns * STEP + REST

  useEffect(() => {
    beforeCheck?.(() => (prefersReducedMotion() ? null : new Promise<boolean>(done => setRun({ done: () => done(true) }))))
    return () => beforeCheck?.(null)
  }, [beforeCheck])
  useEffect(() => {
    if (!run) return
    const over = setTimeout(run.done, long)
    // Left half way, it still answers whoever waits for it.
    return () => { clearTimeout(over); run.done() }
  }, [run, long])
  const was = useRef(evaluation)
  useLayoutEffect(() => {
    if (was.current === evaluation) return
    was.current = evaluation
    setRun(revealed && !prefersReducedMotion() ? { done: () => {} } : null)
  }, [evaluation, revealed])

  const running = !!run || evaluation !== 'unsubmitted'
  const signals = signalsOf(input, spaces)
  const locked = running
  const act: PageContext['act'] = call => { context.act?.(call); context.cue?.('select') }
  const says = (tile: string | null) => tiles.find(one => one.id === tile)?.says ?? ''
  const [wide, high] = [circuit.gates[0]!.w, circuit.gates[0]!.h]
  const face = (tile: string) => <span className="sx-tile-face" data-live=""><GateFace gate={says(tile) as GateName} w={wide} h={high} /></span>
  const { root, space, tray, carrying } = useTiles({
    spaces: missing === 'gate' ? spaces : [], tiles: missing === 'gate' ? tiles.map(tile => tile.id) : [], onlyFor: tile => tiles.find(one => one.id === tile)?.only, once: true,
    locked, judged: evaluation !== 'unsubmitted', word: says, face, act,
  })
  const holeOf = (kind: 'input' | 'gate' | 'output', index: number) => holes.findIndex(hole => hole.at === kind && hole.index === index)
  const mark = evaluation === 'correct' ? 'right' : revealed ? 'answer' : evaluation === 'incorrect-retry' ? 'wrong' : 'none'

  const bit = (kind: 'input' | 'output', index: number, box: Box) => {
    const hole = holeOf(kind, index)
    const put = kind === 'input' ? signals[input.inputs[index]!.name] ?? null : outputShows(input, spaces, index)
    const reached = kind === 'output' && running ? (signals[input.outputs[index]!.from] === put ? (revealed ? 'answer' : 'right') : 'wrong') : undefined
    const style = { ...at(box), width: box.w, height: box.h, ...wait((circuit.columns - 1) * STEP + TRAVEL) }
    const name = `${kind === 'input' ? 'Input' : 'Output'} ${index + 1} of ${input[`${kind}s`].length}`
    if (hole < 0) return <span key={`${kind}${index}`} className="sx-bit" data-bit={put} data-goal={kind === 'output' ? '' : undefined} data-reached={reached} style={style}><i>{put}</i></span>
    const set = (next: Bit) => act({ action: 'place', tile: `${hole + 1}:${next}`, space: String(hole + 1) })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '0' || event.key === '1') { event.preventDefault(); set(Number(event.key) as Bit) }
      else if (put !== null && (event.key === 'Backspace' || event.key === 'Delete')) { event.preventDefault(); act({ action: 'take-out', space: String(hole + 1) }) }
    }
    return (
      <button key={`${kind}${index}`} type="button" className="sx-bit" data-bit={put ?? '?'} data-reached={reached} disabled={locked} style={style}
        aria-label={`${name}, ${put ?? 'not answered'}. Press to change it.`} onClick={() => set(put === 1 ? 0 : 1)} onKeyDown={onKeyDown}>
        <i key={String(put)} data-turned={put === null ? undefined : ''}>{put ?? '?'}</i>
      </button>
    )
  }

  return (
    <div className="sx-gates-page" data-testid="page-logic-gates">
      <Question id={id} text={input.prompt} />
      <div ref={root} className="sx-tiles sx-tiles-maths sx-part sx-gates" data-mark={mark} data-tall={input.inputs.length > (missing === 'gate' ? 3 : 4) || undefined} data-columns={circuit.columns} data-phase={run ? 'run' : running ? 'lit' : 'still'} data-carrying={carrying} role="group" aria-labelledby={id}>
        <p className="sx-page-said">{inWords(input)}</p>
        <div className="sx-gates-card">
          <div ref={sheetRef} className="sx-gates-sheet" style={{ height: circuit.height + 6 }}>
            <svg className="sx-gates-wires" width={circuit.width} height={circuit.height + 6} aria-hidden="true">
              {/* A wire goes on under the end of the one before it, so where they meet is not seen. */}
              {[...circuit.wires].reverse().map(({ from, gap, paths, dots }) => (
                <g key={`${from}${gap}`} style={wait(gap * STEP)} data-bit={signals[from] ?? undefined}>
                  {paths.map(d => <path key={d} className="sx-wire-clear" d={d} />)}
                  {paths.map(d => <path key={d} className="sx-wire" d={d} />)}
                  {running && signals[from] !== null ? paths.map(d => <path key={d} className="sx-wire-lit" pathLength={1} d={d} />) : null}
                  {dots.map(([x, y]) => <circle key={y} className="sx-wire-dot" cx={x} cy={y} r={5} />)}
                  {running && signals[from] !== null ? dots.map(([x, y]) => <circle key={y} className="sx-wire-dot-lit" cx={x} cy={y} r={signals[from] ? 7 : 5.5} />) : null}
                </g>
              ))}
            </svg>
            {circuit.inputs.map((box, i) => bit('input', i, box))}
            {circuit.gates.map((box, i) => {
              const { is } = input.gates[i]!
              const style = { ...at(box), width: box.w, height: box.h, ...wait((box.column - 1) * STEP + TRAVEL) }
              if (is !== '?') return <span key={i} className="sx-gates-gate" style={style}><GateFace gate={is} w={box.w} h={box.h} /></span>
              const { button, live } = space(holeOf('gate', i))
              return <span key={i} className="sx-gates-gate" style={style}><button {...button}>{live}</button></span>
            })}
            {circuit.outputs.map((box, i) => bit('output', i, box))}
          </div>
        </div>
        {missing === 'gate' ? tray : null}
      </div>
    </div>
  )
}

const inWords = ({ inputs, gates, outputs }: LogicGatesInput) => {
  const said = (name: string) => { const i = inputs.findIndex(one => one.name === name); return i >= 0 ? `input ${i + 1}` : `gate ${gates.findIndex(one => one.name === name) + 1}` }
  return [
    ...inputs.map(({ is }, i) => `Input ${i + 1} is ${is === '?' ? 'missing' : is}.`),
    ...gates.map(({ is, of }, i) => `Gate ${i + 1} is ${is === '?' ? 'missing' : is}, and takes ${of.map(said).join(' and ')}.`),
    ...outputs.map(({ from, is }, i) => `Output ${i + 1} comes from ${said(from)}${is === '?' ? '' : `, and has to be ${is}`}.`),
  ].join(' ')
}
