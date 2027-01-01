// Lines of maths that stand alone are steps, set under each other with their equals signs in one line:
//   $p + 3c = 10$
//   $\mark{(c + 2)} + 3c = 10$ (put c + 2 in place of p)
export interface StepLine { left: string; right: string; note?: string }

const STEP = /^\s*\$([^$]+)\$\s*(?:\(([^()$]*(?:\$[^$]+\$[^()$]*)*)\))?[.,;]?\s*$/
const RELATION = /^(?:=|<|>|≤|≥|≈|≠|\\(?:leq?|geq?|approx|neq?|to|rightarrow)(?![a-zA-Z]))/

/** A step cut before its first equals sign, and never inside brackets that LaTeX needs whole. */
function halves(latex: string): [string, string] {
  let depth = 0
  for (let i = 0; i < latex.length; i++) {
    const sign = latex[i]!
    if (sign === '{' || latex.startsWith('\\left', i)) depth++
    else if (sign === '}' || latex.startsWith('\\right', i) && !latex.startsWith('\\rightarrow', i)) depth--
    else if (!depth && RELATION.test(latex.slice(i))) return [latex.slice(0, i).trim(), latex.slice(i).trim()]
  }
  return ['', latex.trim()]
}

export function stepOf(line: string): StepLine | null {
  const found = STEP.exec(line)
  if (!found) return null
  const [left, right] = halves(found[1]!)
  const note = found[2]?.trim()
  return { left, right, ...(note ? { note } : {}) }
}

const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/
const BULLET = /^\s*(?:[-*]|\d+[.)])\s/
/** A list of nothing but sums is steps: without its bullets the equals signs stand in one line. */
function bareSteps(text: string): string {
  return text.replace(/(?:^[ \t]*(?:[-*]|\d+[.)])[ \t].*(?:\n|$))+/gm, list => {
    const steps = list.trimEnd().split('\n').map(line => line.replace(BULLET, ''))
    return steps.length > 1 && steps.every(step => stepOf(step)?.left) ? steps.join('\n') + (list.endsWith('\n') ? '\n' : '') : list
  })
}
/** Maths as an AI often sends it, between $$ signs or in LaTeX brackets, in the one way Syntax reads: $ signs, and a sum
 *  that stands alone with one step to a line. Code is left as it is. */
export function mathsSaid(text: string): string {
  if (!/\$|\\[[(]/.test(text)) return text
  return text.split(CODE).map((part, n) => (n % 2 ? part : bareSteps(part
    .replace(/\\\((.+?)\\\)/g, (_, latex: string) => `$${latex.trim()}$`)
    .replace(/\$\$([^$]+)\$\$|\\\[([\s\S]+?)\\\]/g, (_, dollars: string | undefined, brackets: string, at: number, all: string) => {
      const steps = (dollars ?? brackets).replace(/\\(?:begin|end)\{[a-z]+\*?\}/g, '').split(/\\\\|\n/).map(step => step.replaceAll('&', '').trim()).filter(Boolean).map(step => `$${step}$`)
      const lead = all.slice(all.lastIndexOf('\n', at - 1) + 1, at)
      const rest = all.slice(at + _.length).split('\n')[0]!
      if (/[^\s.,;]/.test(rest) || BULLET.test(lead)) return steps.join(', ')
      return (lead.trim() ? '\n\n' : '') + steps.join('\n')
    })))).join('')
}

const EQUATION =/=|<|>|≤|≥|≈|\\(?:leq?|geq?|approx)(?![a-zA-Z])/
/** The equations inside the sentences of a text, by paragraph. Steps on lines of their own are not among them. */
export const equationsInWords = (text: string): string[][] =>
  text.replace(/```[\s\S]*?```/g, '').split('\n').filter(line => !stepOf(line))
    .map(line => [...line.matchAll(/\$([^$]+)\$/g)].map(([, latex]) => latex!.trim()).filter(latex => EQUATION.test(latex)))
