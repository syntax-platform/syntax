// An answer that is a graph: a solid piece with the page's own graph on it, on the same axes as the others. A wrong one
// shows where the right curve would be.
import { curvesAt, type Parting, type PlotInput } from '@syntax-platform/course'
import { Plot } from '../plot/PlotPage'
import { SAID, type TileLook } from '../core/AnswerTile'
import { Sign } from '../core/Sign'
import { plain } from '@syntax-platform/course/parts/core/text'
import '../choose-many/pieces.css'
import './graph-answer.css'

const STILL = { answer: { evaluation: 'unsubmitted' as const }, setAnswer() {} }
const SIGN: Partial<Record<TileLook, 'tick' | 'cross'>> = { right: 'tick', shown: 'tick', again: 'cross', tried: 'cross' }

export function GraphAnswer({ graph, label, parting, look, closed, tabIndex, testId, onPress }: {
  graph: PlotInput
  label: string
  /** Where it leaves the right one. */
  parting: Parting | null
  look: TileLook | undefined
  closed: boolean
  tabIndex: number
  testId: string
  onPress: () => void
}) {
  const sign = look && SIGN[look]
  const landing = look === 'again' && parting ? { look: 'again' as const, still: false, says: null, lands: { point: [parting.x, parting.should] as [number, number] } }
    : look === 'right' ? { look: 'right' as const, still: true, says: null, lands: { curve: curvesAt(graph, {}).f!, says: '' } }
      : null
  return (
    <button type="button" role="radio" className="sx-page-choice sx-solid sx-graph-answer" aria-checked={look === 'picked' || look === 'again' || look === 'right'} aria-disabled={closed || undefined} aria-label={plain(label) + (look ? SAID[look] ?? '' : '')} tabIndex={tabIndex} data-look={look} data-testid={testId} onClick={() => { if (!closed) onPress() }}>
      <span className="sx-graph-paper" aria-hidden="true"><Plot input={graph} context={STILL} landing={landing} fills small /></span>
      {sign ? <Sign of={sign} /> : null}
    </button>
  )
}
