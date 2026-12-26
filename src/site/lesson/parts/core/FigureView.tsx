// Draws a figure. Colours come from the figure tokens, so a figure is the one coloured thing at rest.
import type { Said } from '@syntax-platform/course'
import type { Figure } from '@syntax-platform/course/parts/core/figure'
import type { AnswerLook } from '../../../course/pageTypes'
import { CodeView } from '../code/CodeView'
import type { Picks } from '../choose-many/pick'
import { BarsView } from '../figures/BarsView'

export function FigureView({ figure, ...drawn }: { figure: Figure; said?: Said; look?: AnswerLook; may?: readonly Said[]; pick?: Picks }) {
  if (figure.type === 'bars') return <BarsView figure={figure} {...drawn} />
  return (
    <div className="sx-figure sx-figure-code">
      <CodeView code={figure.code} language={figure.language} notes={figure.notes} />
    </div>
  )
}
