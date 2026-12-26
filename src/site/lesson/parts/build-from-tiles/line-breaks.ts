// Where the line of maths may wrap. A narrow screen has to break the line somewhere, and the worst
// place is between a space and the thing it multiplies ("= [ ]" on one row and "x + [ ]" on the
// next). So each fixed piece of the line is cut before every sign that stands between two things
// at the top level (=, <, >, +, - and their named forms), and the line wraps before a sign first.
//
// This only decides how the line is drawn. It reads no meaning into the maths and changes nothing
// that is marked.

const RELATIONS = new Set(['le', 'leq', 'ge', 'geq', 'ne', 'neq', 'approx', 'lt', 'gt'])
const TIMES = new Set(['times', 'div', 'cdot'])
const LEADS = /^(?:[=<>+-]|\\(?:le|leq|ge|geq|ne|neq|approx|lt|gt)(?![a-zA-Z]))/

/** Does this cut piece begin with a sign? The line prefers to wrap just before such a piece. */
const leadsWithSign = (chunk: string): boolean => LEADS.test(chunk)

/**
 * One fixed piece of the line, cut before each top-level sign. Nothing inside brackets, braces or
 * bars is cut, and a minus that only makes a number negative stays with its number.
 * `opensLine` is true for the piece that starts the line: a sign at its very start has nothing before it.
 */
function cutBeforeSigns(piece: string, opensLine: boolean): string[] {
  const cuts: number[] = []
  let depth = 0
  let inBars = false
  // What stands just before the place being read, at the top level.
  let before: 'nothing' | 'sign' | 'value' = opensLine ? 'nothing' : 'value'
  for (let i = 0; i < piece.length; i++) {
    const c = piece[i]!
    if (c === '\\') {
      // A command, or one escaped character: read past its name.
      let j = i + 1
      if (/[a-zA-Z]/.test(piece[j] ?? '')) while (/[a-zA-Z]/.test(piece[j] ?? '')) j++
      else j++
      const name = piece.slice(i + 1, j)
      if (depth === 0 && !inBars) {
        if (RELATIONS.has(name)) {
          if (i > 0) cuts.push(i)
          before = 'sign'
        } else if (TIMES.has(name)) before = 'sign'
        else if (name !== 'left' && name !== 'right') before = 'value'
      }
      i = j - 1
      continue
    }
    if (/\s/.test(c)) continue
    if (c === '(' || c === '[' || c === '{') { depth++; continue }
    if (c === ')' || c === ']' || c === '}') { depth = Math.max(0, depth - 1); if (depth === 0) before = 'value'; continue }
    if (c === '|') { inBars = !inBars; if (!inBars && depth === 0) before = 'value'; continue }
    if (depth > 0 || inBars) continue
    if (c === '=' || c === '<' || c === '>') {
      if (i > 0) cuts.push(i)
      before = 'sign'
    } else if (c === '+' || c === '-') {
      // Between two things it is a sign to wrap before. After a sign, or at the start, it belongs to its number.
      if (before === 'value' && i > 0) cuts.push(i)
      before = 'sign'
    } else if (c === '^' || c === '_') before = 'sign'
    else before = 'value'
  }
  const out: string[] = []
  let from = 0
  for (const at of [...cuts, piece.length]) {
    const chunk = piece.slice(from, at).trim()
    if (chunk) out.push(chunk)
    from = at
  }
  return out
}

/** One thing drawn in the line: a piece of fixed maths, or a space by its index. */
export type LineItem = { kind: 'maths'; latex: string } | { kind: 'space'; index: number } | { kind: 'fraction'; over: number; under: number }

const OPENS = /\\frac\s*\{$/
/** Whether the spaces `i` and `i + 1` are the top and the bottom of one fraction. */
export const isOver = (fixed: readonly string[], i: number) => OPENS.test(fixed[i] ?? '') && /^\}\s*\{$/.test(fixed[i + 1] ?? '')
/** A fixed piece without the braces of the fractions on either side of it. */
export const bare = (fixed: readonly string[], i: number) => (isOver(fixed, i - 1) ? '' : (isOver(fixed, i - 2) ? fixed[i]!.replace(/^\}/, '') : fixed[i]!).replace(isOver(fixed, i) ? OPENS : /$^/, '').trim())

/**
 * The whole line as groups that are kept together when the line wraps. A group begins at each
 * sign, so a space stays with what it multiplies and with the sign in front of it.
 */
export function wrapGroups(fixed: readonly string[]): LineItem[][] {
  const groups: LineItem[][] = [[]]
  const spaces = fixed.length - 1
  fixed.forEach((_, i) => {
    const chunks = cutBeforeSigns(bare(fixed, i), i === 0)
    chunks.forEach((chunk, k) => {
      if (leadsWithSign(chunk) && groups.at(-1)!.length) groups.push([])
      // Empty braces keep a sign at the edge of a piece spaced as a sign between two things.
      const first = i === 0 && k === 0
      const last = i === spaces && k === chunks.length - 1
      groups.at(-1)!.push({ kind: 'maths', latex: `${first ? '' : '{}'}${chunk}${last ? '' : '{}'}` })
    })
    if (isOver(fixed, i)) groups.at(-1)!.push({ kind: 'fraction', over: i, under: i + 1 })
    else if (i < spaces && !isOver(fixed, i - 1)) groups.at(-1)!.push({ kind: 'space', index: i })
  })
  return groups.filter(group => group.length)
}
