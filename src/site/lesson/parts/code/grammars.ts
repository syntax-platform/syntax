// Reads code into coloured pieces. It is fetched only when a page shows code, and a language only when it is used.
import type { Parser } from '@lezer/common'
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight'
import type { Tone } from './lines'

const tone = (name: Tone) => `sx-tok-${name}`

/** The few colours code is drawn in. The reader and the editor share them, so a program looks the same in both. */
export const codeTones = tagHighlighter([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.self, t.bool, t.null, t.tagName], class: tone('word') },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], class: tone('text') },
  { tag: [t.number, t.unit, t.color, t.atom], class: tone('number') },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName)), t.function(t.definition(t.propertyName)), t.className, t.typeName, t.attributeName], class: tone('name') },
  { tag: [t.propertyName, t.definition(t.propertyName)], class: tone('plain') },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment, t.meta], class: tone('quiet') },
  { tag: [t.punctuation, t.bracket, t.separator, t.operator, t.derefOperator, t.angleBracket], class: tone('sign') },
])

export type ReadCode = (code: string) => { from: number; to: number; tone: Tone }[]

export function readerOf(grammar: Parser | null): ReadCode {
  if (!grammar) return () => []
  return code => {
    const pieces: ReturnType<ReadCode> = []
    highlightTree(grammar.parse(code), codeTones, (from, to, name) => pieces.push({ from, to, tone: name.slice('sx-tok-'.length) as Tone }))
    return pieces
  }
}
