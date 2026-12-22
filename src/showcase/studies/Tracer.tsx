import { useState } from 'react'
import { Key } from '../../site/ui/key'
import { PROGRAM, TRACE } from './rules'
import { Foot, Stage } from './Scene'

export function Tracer() {
  const [step, setStep] = useState(0)
  const now = TRACE[step]!
  const before = TRACE[step - 1]
  const last = step === TRACE.length - 1
  return (
    <>
      <Stage label="A program and what it holds">
        <div className="sx-study-trace">
          <ol className="sx-study-code">
            <i style={{ transform: `translateY(${(step - 1) * 100}%)`, opacity: step ? 1 : 0 }} />
            {PROGRAM.map((line, i) => <li key={line} aria-current={i === step - 1 ? 'step' : undefined} data-ran={i < step || undefined}><code>{line}</code></li>)}
          </ol>
          <dl className="sx-study-boxes">
            {(['x', 'y'] as const).map(name => (
              <div key={name} data-changed={(before && before[name] !== now[name]) || undefined}>
                <dt>{name}</dt>
                <dd key={now[name]}>{now[name] ?? '?'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Stage>
      <Foot say={now.why} done={last}>
        <Key size="small" width="words" tone="quiet" waiting={!step} onClick={() => setStep(Math.max(0, step - 1))}>Back</Key>
        <Key size="small" width="words" onClick={() => setStep(last ? 0 : step + 1)}>{last ? 'Start Again' : 'Run Next Line'}</Key>
      </Foot>
    </>
  )
}
