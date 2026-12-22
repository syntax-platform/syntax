// Draws rich text: words, maths (KaTeX), code.
import katex from 'katex'
import { pieces } from '@syntax-platform/course/parts/core/text'

/** One piece of maths for the eye only. Whatever holds it must carry its name in words. */
export function Tex({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, { throwOnError: false, output: 'html' })
  return <span className="sx-maths" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const UNIT = /(\d) (?=(?:[kcmµn]?m|[kmµ]?g|[mµ]?s|[kM]?Hz|°[CF]|[mk]?[JNWVA]|[kh]?Pa|m?[lL]|min|h|dB|km\/h|m\/s²?|%)(?![\p{L}\d]))/gu

/** A number and its unit stay on one line: "3 cm", "9.8 N", "20 °C". */
function keepUnits(words: string): string {
  return words.replace(UNIT, '$1\u00a0')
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
        if (piece.kind === 'bold') return <strong key={i}>{keepUnits(piece.body)}</strong>
        if (piece.kind === 'term') return <dfn key={i} title={piece.definition} aria-label={`${piece.body}. ${piece.definition}`}>{piece.body}</dfn>
        if (piece.kind === 'code') return <code key={i} className="sx-code" data-short={piece.body.length <= 24 || undefined}>{piece.body}</code>
        return <span key={i}>{keepUnits(piece.body)}</span>
      })}
    </>
  )
}
