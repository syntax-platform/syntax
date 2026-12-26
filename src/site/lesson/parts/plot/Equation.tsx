// The live equation of a curve, in the quiet maths of a figure. A number has a place as wide as its longest, and its sign has one too, so nothing else moves in a drag.
import { equationInWords, type EquationPiece } from '@syntax-platform/course'
import { mathsWidth } from './labels'

const Text = ({ text }: { text: string }) => text.split(/(\^\d|[a-z])/).map((part, i) => (/^\^/.test(part) ? <sup key={i}>{part.slice(1)}</sup> : /^[a-z]$/.test(part) ? <i key={i}>{part}</i> : part.replace(/-/g, '\u2212')))

export function Equation({ pieces, every, lit, onLight, met }: { pieces: readonly EquationPiece[]; every: readonly (readonly EquationPiece[])[]; lit: string | null; onLight(color: string | null): void; met: boolean }) {
  return (
    <div className="sx-plot-maths sx-equation" role="group" aria-label="Equation" data-met={met || undefined}>
      <span className="sx-page-said">{equationInWords(pieces)}{met ? ', right' : ''}</span>
      <span className="sx-equation-line" aria-hidden="true">
        {pieces.map((piece, i) => {
          if ('text' in piece) return <span key={i} className="sx-equation-text"><Text text={piece.text} /></span>
          const wide = Math.max(...[piece, ...every.map(one => one[i])].map(one => (one && 'number' in one ? mathsWidth(one.number, 1) : 0)))
          return (
            <span key={i} data-color={piece.color} className="sx-ratio-part" data-lit={(piece.color && piece.color === lit) || undefined} onPointerEnter={() => onLight(piece.color ?? null)} onPointerLeave={() => onLight(null)}>
              {piece.sign ? <span className="sx-equation-sign">{piece.sign}</span> : null}
              <b className="sx-ratio-number" style={{ width: `${wide.toFixed(2)}em` }}><span>{piece.number}</span></b>
            </span>
          )
        })}
      </span>
    </div>
  )
}
