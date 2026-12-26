// The rover's program: a stack of solid blocks. A block that is given lies flat, a hole is a well of the shape that fits it,
// and a block put into it is the same solid piece that lies in the tray.
import type { ReactNode } from 'react'
import type { CodeLine } from '../code/lines'
import './program.css'

/** What a command does, and what a condition looks for. A condition's road is dashed: it is looked at, not driven. */
const DRAWN: Record<string, ReactNode> = {
  'forward()': <path d="M12 20V5M5.5 11.5 12 5l6.5 6.5" />,
  'left()': <path d="M18 20v-6a4 4 0 0 0-4-4H5M10.5 4.5 5 10l5.5 5.5" />,
  'right()': <path d="M6 20v-6a4 4 0 0 1 4-4h9M13.5 4.5 19 10l-5.5 5.5" />,
  'road_ahead()': <><path d="M12 21v-2.5M12 15v-2.5" /><path d="M6 10.5 12 4.5l6 6" /></>,
  'road_left()': <><path d="M20 12h-2.5M14.5 12H12" /><path d="M9.5 6l-6 6 6 6" /></>,
  'road_right()': <><path d="M4 12h2.5M9.5 12H12" /><path d="M14.5 6l6 6-6 6" /></>,
  'at_goal()': <path data-full="" d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.5l6.3-.8z" />,
}
function Sign({ of }: { of: string }) {
  const not = of.startsWith('not ')
  const drawn = DRAWN[not ? of.slice(4) : of]
  return drawn ? <svg className="sx-block-sign" viewBox="0 0 24 24" aria-hidden="true">{drawn}{not ? <path data-not="" d="M4 4l16 16" /> : null}</svg> : null
}

/** A piece that can be picked up. */
export const Piece = ({ says, is }: { says: string; is: 'command' | 'condition' }) => <span className="sx-tile-face sx-block" data-live="" data-is={is}><Sign of={says} />{says}</span>

export interface ProgramProps {
  lines: readonly CodeLine[]
  /** The line that is being done, or where it stopped. */
  at: number
  /** What each condition said when it was last asked, by its line. */
  said: ReadonlyMap<number, boolean>
  hole(at: number, whole: boolean): ReactNode
}

export function Program({ lines, at, said, hole }: ProgramProps) {
  return (
    <div className="sx-prog" role="group" aria-label="The program">
      {lines.map(({ number, indent, runs }) => {
        const whole = runs.length === 1 && runs[0]!.mark !== undefined
        const text = runs.flatMap(run => run.bits.map(bit => bit.text)).join('')
        const here = number === at
        return (
          <div key={number} className="sx-prog-line" data-lit={here ? '' : undefined}>
            <span className="sx-prog-number" aria-hidden="true">{here ? <i /> : number}</span>
            {Array.from({ length: Math.round(indent / 4) }, (_, i) => <span key={i} className="sx-prog-in" />)}
            {whole ? hole(runs[0]!.mark!, true) : (
              <code className="sx-given" data-asks={/^(while|if|elif)\b/.test(text) ? '' : undefined}>
                {DRAWN[text] ? <Sign of={text} /> : null}
                {runs.map((run, i) => run.mark !== undefined ? hole(run.mark, false) : <span key={i}>{run.bits.map((bit, j) => <span key={j} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>)}
              </code>
            )}
            {said.has(number) ? <output className="sx-prog-said" data-yes={said.get(number) ? '' : undefined}>{said.get(number) ? 'True' : 'False'}</output> : null}
          </div>
        )
      })}
    </div>
  )
}
