// Mends to a program that can mean only one thing, made before it is checked: a program sent on one line with "\n"
// where its lines end, and holes written another way than ___. Nothing that could change what a program does.

/** The program with each \n and \t outside its strings made a real line end or tab. Only for a program that has no real
 *  line end at all, where the backslashes can only be lines that were escaped once too often. */
export function linesMended(code: string): string {
  if (code.includes('\n') || !/\\[nt]/.test(code)) return code
  let out = ''
  let quote = ''
  for (let i = 0; i < code.length; i++) {
    const char = code[i]!
    if (quote) {
      out += char
      if (char === '\\') out += code[++i] ?? ''
      else if (code.startsWith(quote, i)) { out += quote.slice(1); i += quote.length - 1; quote = '' }
      continue
    }
    if (char === '\\' && (code[i + 1] === 'n' || code[i + 1] === 't')) { out += code[++i] === 'n' ? '\n' : '\t'; continue }
    if (char === '"' || char === "'" || char === '`') {
      quote = code.startsWith(char.repeat(3), i) ? char.repeat(3) : char
      out += quote
      i += quote.length - 1
      continue
    }
    out += char
  }
  // An open string means the reading went wrong somewhere: then nothing is changed.
  return quote ? code : out
}

const OTHER_HOLES = /__HOLE__|\[HOLE\]|<HOLE>|\{HOLE\}|\[BLANK\]|__BLANK__|<BLANK>/g
const HOLES = /_{3,}/g

/** The program with its holes written as ___, when it has none written so and exactly one other kind for each hole. */
export function holesMended(code: string, holes: number): string {
  if ((code.match(HOLES) ?? []).length || (code.match(OTHER_HOLES) ?? []).length !== holes) return code
  return code.replace(OTHER_HOLES, '___')
}

const CODE_FIELDS = ['code', 'solution', 'starter'] as const
type Loose = Record<string, unknown>

/** A page's input with each of its programs mended. */
export function codeMended(input: Loose): Loose {
  const mend = (one: Loose) => {
    const fixed: Loose = { ...one }
    for (const field of CODE_FIELDS) if (typeof fixed[field] === 'string') fixed[field] = linesMended(fixed[field] as string)
    return fixed
  }
  const fixed = mend(input)
  if (Array.isArray(fixed.files)) fixed.files = fixed.files.map(file => (file && typeof file === 'object' ? mend(file as Loose) : file))
  if (typeof fixed.code === 'string' && Array.isArray(fixed.holes)) fixed.code = holesMended(fixed.code, fixed.holes.length)
  return fixed
}
