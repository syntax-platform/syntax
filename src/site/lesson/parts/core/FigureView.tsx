// Draws a figure. Colours come from the figure tokens, so a figure is the one coloured thing at rest.
import type { Figure } from '@syntax-platform/course/parts/core/figure'
import { figureInWords } from '@syntax-platform/course/parts/core/figure'
import { CodeView } from '../code/CodeView'

export function FigureView({ figure }: { figure: Figure }) {
  if (figure.type === 'code') {
    return (
      <div className="sx-figure sx-figure-code">
        <CodeView code={figure.code} language={figure.language} notes={figure.notes} />
      </div>
    )
  }
  // Drawn with boxes and real text, not a scaled picture, so the words keep their size on a phone.
  const top = Math.max(...figure.bars.map(b => b.value), 1)
  const tallest = 84
  return (
    <figure className="sx-figure sx-figure-bars" role="img" aria-label={figureInWords(figure)}>
      <div className="sx-figure-plot" aria-hidden="true">
        {figure.bars.map((b, i) => (
          <div className="sx-figure-col" key={i}>
            <span className="sx-figure-value">{b.value}</span>
            <span className="sx-figure-bar" style={{ height: Math.max(Math.round((b.value / top) * tallest), 2) }} />
          </div>
        ))}
      </div>
      <div className="sx-figure-names" aria-hidden="true">
        {figure.bars.map((b, i) => <span className="sx-figure-label" key={i}>{b.label}</span>)}
      </div>
      <figcaption aria-hidden="true">{figure.title}{figure.unit ? ` (${figure.unit})` : ''}</figcaption>
    </figure>
  )
}
