// The working of a line of the plan, in the colours that its points and lines have on the graph.
import { memo } from 'react'
import katex from 'katex'
import type { Ink, Own } from '@syntax-platform/course/parts'

/** Only our own command may make HTML: a class for a colour. */
const trust = (context: { command: string }) => context.command === '\\htmlClass'
const made = new Map<string, string>()

/** Marks what has a colour of its own on the graph. What is only given is blue there, and stays plain here. */
export const inked = (inks: Record<string, Ink>): Own => (name, latex) => (inks[name] && inks[name] !== 'blue' ? `\\htmlClass{sx-inked-${inks[name]}}{${latex}}` : latex)

/** The same, with blue for what is given. */
export const inkedAll = (inks: Record<string, Ink>, given: (name: string) => boolean): Own => (name, latex) => {
  const ink = inks[name] ?? (given(name) ? 'blue' : null)
  return ink ? `\\htmlClass{sx-inked-${ink}}{${latex}}` : latex
}

/** Maths that is also heard. */
export const Working = memo(function Working({ latex }: { latex: string }) {
  let html = made.get(latex)
  if (html === undefined) made.set(latex, html = katex.renderToString(latex, { throwOnError: false, output: 'htmlAndMathml', trust, strict: false }))
  return <span className="sx-working" dangerouslySetInnerHTML={{ __html: html }} />
})
