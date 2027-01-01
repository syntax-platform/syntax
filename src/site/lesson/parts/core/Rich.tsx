// Draws rich text: words, maths (KaTeX), code.
import type { ReactNode } from 'react'
import katex, { type KatexOptions } from 'katex'
import { pieces } from '@syntax-platform/course/parts/core/text'

/** Marks each letter that stands for a number, so it is seen before the sum is read: y on one colour, x on another, as on
 *  the axes of a graph. `html` is what KaTeX drew. */
export const markLetters = (html: string): string => html.replace(/class="mord mathnormal"([^>]*>)([a-zA-Z])</g, 'class="mord mathnormal sx-letter" data-letter="$2"$1$2<')

const DRAWN_MOST = 400
const drawn = new Map<string, string>()

/** `\mark{…}` is the part of a step that changes. It is the only class an author can give. */
const MARKING: KatexOptions = {
  throwOnError: false,
  strict: false,
  macros: { '\\mark': '\\htmlClass{sx-swap}{#1}' },
  trust: context => context.command === '\\htmlClass' && context.class === 'sx-swap',
}

/** A formula as KaTeX writes it, with MathML too, so a screen reader is given the maths. It is drawn once: a press draws every tile of its page again. */
export function drawnMaths(latex: string): string {
  let html = drawn.get(latex)
  if (html === undefined) {
    html = katex.renderToString(latex, { ...MARKING, output: 'htmlAndMathml' })
    if (drawn.size >= DRAWN_MOST) drawn.clear()
    drawn.set(latex, html)
  }
  return html
}

/** One piece of maths for the eye only. Whatever holds it must carry its name in words. */
export function Tex({ latex }: { latex: string }) {
  const html = markLetters(katex.renderToString(latex, { ...MARKING, output: 'html' }))
  return <span className="sx-maths" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const UNIT = /(\d) (?=(?:[kcmµn]?m|[kmµ]?g|[mµ]?s|[kM]?Hz|°[CF]|[mk]?[JNWVA]|[kh]?Pa|m?[lL]|min|h|dB|km\/h|m\/s²?|%)(?![\p{L}\d]))/gu

// No look behind: Safari before 16.4 cannot read it, and Syntax would not open.
const LEAD = /(^|[^\p{L}\d])(\p{L}{1,3}) (?=\d{1,3}(?![\p{L}\d]))/gu

const MINUS = /(^|[\s([{=<>+*/×÷,;:~≈≤≥])-(?=[.,]?\d)/g

/** A number stays on one line with its unit, and with a short word before it: "3 cm", "20 °C", "1 and 0". A hyphen that
 *  makes a number less than zero is drawn as a minus sign, as the pictures draw it. A date and "well-known" keep theirs. */
export function keepNumbers(words: string): string {
  return words.replace(MINUS, '$1\u2212').replace(UNIT, '$1\u00a0').replace(LEAD, '$1$2\u00a0')
}

const CLOSES = /^[,.;:!?)\]”"]+/
/** A formula or code longer than this may still break, or it would run out of its line. */
const HELD = 24

/** A code word stands on a ground a little wider than itself. What touches it, as a full stop or a bracket does, comes as near as it does to any word. */
const Code = ({ children, before = '', after = '' }: { children: string; before?: string; after?: string }) =>
  <code className="sx-code" data-short={children.length <= HELD || undefined} data-touched-before={/\S$/.test(before) || undefined} data-touched-after={/^\S/.test(after) || undefined}>{children}</code>

/** A new word can be code itself: "a **`for` loop**". `before` and `after` are what stands around it. */
const codeIn = (words: string, before: string, after: string) => words.split(/`([^`]+)`/).map((part, i, parts) =>
  i % 2 ? <Code key={i} before={parts[i - 1] || (i === 1 ? before : '')} after={parts[i + 1] || (i === parts.length - 2 ? after : '')}>{part}</Code> : keepNumbers(part))

/** `full` is for words that stand alone on a tile: a formula there is drawn at its full height, not squeezed into a line. */
export function Rich({ text, full }: { text: string; full?: boolean }) {
  const all = pieces(text)
  // A comma or full stop stays on the line of the formula or code it closes.
  const closing = all.map((piece, i) => {
    const before = all[i - 1]
    return piece.kind === 'words' && (before?.kind === 'maths' || before?.kind === 'code') && before.body.length <= HELD ? CLOSES.exec(piece.body)?.[0] ?? '' : ''
  })
  const wordsAt = (i: number) => (all[i]?.kind === 'words' ? all[i].body : '')
  const held = (i: number, drawn: ReactNode) => (closing[i + 1] ? <span key={i} style={{ whiteSpace: 'nowrap' }}>{drawn}{closing[i + 1]}</span> : drawn)
  return (
    <>
      {all.map((piece, i) => {
        if (piece.kind === 'maths') {
          const html = drawnMaths(full ? `\\displaystyle ${piece.body}` : piece.body)
          return held(i, <span key={i} className="sx-maths" dangerouslySetInnerHTML={{ __html: html }} />)
        }
        if (piece.kind === 'bold') return <strong key={i}>{codeIn(piece.body, wordsAt(i - 1), wordsAt(i + 1))}</strong>
        if (piece.kind === 'stress') return <em key={i}>{keepNumbers(piece.body)}</em>
        if (piece.kind === 'term') return <dfn key={i} title={piece.definition} aria-label={`${piece.body}. ${piece.definition}`}>{piece.body}</dfn>
        if (piece.kind === 'code') return held(i, <Code key={i} before={wordsAt(i - 1)} after={wordsAt(i + 1)}>{piece.body}</Code>)
        return <span key={i}>{keepNumbers(piece.body.slice(closing[i]!.length))}</span>
      })}
    </>
  )
}
