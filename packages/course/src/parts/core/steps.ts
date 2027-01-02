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

/** A worked example in the moves it comes in: each is a line of maths, with the words before it. Null where the lines do not
 *  say why. */
export function movesOf(text: string): string[] | null {
  const moves: string[] = []
  let held: string[] = [], noted = 0, inCode = false
  for (const line of text.split('\n')) {
    held.push(line)
    if (/^\s*(?:```|~~~)/.test(line)) inCode = !inCode
    const step = inCode ? null : stepOf(line)
    if (!step) continue
    if (step.note) noted++
    moves.push(held.join('\n'))
    held = []
  }
  if (noted < 2) return null
  if (held.length) moves.push([moves.pop()!, ...held].join('\n'))
  return moves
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
const REASON = /^([ \t]*\$[^$\n]+\$)[ \t]*(?:[:,–—-][ \t]+(?=\S)|[ \t](?=[A-Z]))([^()\n]{2,90}?)[.;]?[ \t]*$/
/** Lines of maths under each other that say why in plain words: \`$x = 3$ Take 1 from both sides.\` The reason goes in brackets. */
function reasonsSaid(text: string): string {
  const lines = text.split('\n')
  const said = lines.map(line => {
    const [, sum, why] = REASON.exec(line) ?? []
    return sum && why && stepOf(sum)?.left && (why.match(/\$/g)?.length ?? 0) % 2 === 0 ? `${sum} (${why})` : null
  })
  const near = (i: number, by: 1 | -1): boolean => {
    for (let at = i + by; at >= 0 && at < lines.length; at += by) if (lines[at]!.trim()) return said[at] !== null || stepOf(lines[at]!) !== null
    return false
  }
  return lines.map((line, i) => (said[i] && (near(i, 1) || near(i, -1)) ? said[i] : line)).join('\n')
}
/** Maths as an AI often sends it, between $$ signs or in LaTeX brackets, in the one way Syntax reads: $ signs, and a sum
 *  that stands alone with one step to a line. Code is left as it is. */
export function mathsSaid(text: string): string {
  if (!/\$|\\[[(]/.test(text)) return text
  return text.split(CODE).map((part, n) => (n % 2 ? part : reasonsSaid(bareSteps(part
    .replace(/\\\((.+?)\\\)/g, (_, latex: string) => `$${latex.trim()}$`)
    .replace(/\$\$([^$]+)\$\$|\\\[([\s\S]+?)\\\]/g, (_, dollars: string | undefined, brackets: string, at: number, all: string) => {
      const steps = (dollars ?? brackets).replace(/\\(?:begin|end)\{[a-z]+\*?\}/g, '').split(/\\\\|\n/).map(step => step.replaceAll('&', '').trim()).filter(Boolean).map(step => `$${step}$`)
      const lead = all.slice(all.lastIndexOf('\n', at - 1) + 1, at)
      const rest = all.slice(at + _.length).split('\n')[0]!
      if (/[^\s.,;]/.test(rest) || BULLET.test(lead)) return steps.join(', ')
      return (lead.trim() ? '\n\n' : '') + steps.join('\n')
    }))))).join('')
}

const EQUATION =/=|<|>|≤|≥|≈|\\(?:leq?|geq?|approx)(?![a-zA-Z])/
/** The equations inside the sentences of a text, by paragraph. Steps on lines of their own are not among them. */
export const equationsInWords = (text: string): string[][] =>
  text.replace(/```[\s\S]*?```/g, '').split('\n').filter(line => !stepOf(line))
    .map(line => [...line.matchAll(/\$([^$]+)\$/g)].map(([, latex]) => latex!.trim()).filter(latex => EQUATION.test(latex)))
