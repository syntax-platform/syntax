// Draws rich text: words, maths (KaTeX), code.
import katex from 'katex'
import { pieces } from './text'

/** One piece of maths for the eye only. Whatever holds it must carry its name in words. */
export function Tex({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, { throwOnError: false, output: 'html' })
  return <span className="sx-maths" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

export function Rich({ text }: { text: string }) {
  return (
    <>
      {pieces(text).map((piece, i) => {
        if (piece.kind === 'maths') {
          // KaTeX writes both what is seen and MathML, so a screen reader is given the maths too.
          const html = katex.renderToString(piece.body, { throwOnError: false, output: 'htmlAndMathml' })
          return <span key={i} className="sx-maths" dangerouslySetInnerHTML={{ __html: html }} />
        }
        if (piece.kind === 'bold') return <strong key={i}>{piece.body}</strong>
        if (piece.kind === 'term') return <dfn key={i} title={piece.definition} aria-label={`${piece.body}. ${piece.definition}`}>{piece.body}</dfn>
        if (piece.kind === 'code') return <code key={i} className="sx-code">{piece.body}</code>
        return <span key={i}>{piece.body}</span>
      })}
    </>
  )
}
