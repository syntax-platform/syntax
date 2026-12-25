// A long text, taken apart so it can be read in short pages: into its paragraphs, or a poem's verses, and those into
// sentences or lines. A page is only ever cut between two of these pieces, so never through a sentence, a line or a
// formula. How much fits is measured by whoever draws it; without a screen, `SCREENS` says about how much does.

export type PassageForm = 'prose' | 'poem'
export interface PassagePiece {
  text: string
  block: number
  /** It belongs to the same quotation as the piece before it, so a page is not cut between them. */
  held: boolean
}
export interface PassageBlock {
  /** `lines` keeps its line breaks: a verse, an address, a list. */
  kind: 'words' | 'lines' | 'heading'
  from: number
  to: number
  /** In a poem, the number of its first line. */
  line?: number
}
export interface Passage { form: PassageForm; blocks: PassageBlock[]; pieces: PassagePiece[] }

/** What must stay whole: maths, code, and bold, stressed or explained words. */
const WHOLE = /\$[^$]+\$|`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\*[^\s*][^*\n]*\*/g
/** The end of a sentence with the marks that close it, and the space after it. Chinese and Japanese need no space. */
const ENDS = /[.!?…؟۔।॥]+["'”’»)\]*_]*\s+|[。！？]+[」』”’）]*\s*|[\u0E00-\u0E7F]\s+(?=[\u0E00-\u0E7F])/g
const SHORT_FORMS = /(?:^|[\s("'“‘])(?:Mr|Mrs|Ms|Mx|Dr|St|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt|Sr|Jr|vs|e\.g|i\.e|cf|al|No|Nos|Vol|Fig|Eq|pp?|ca?|approx|M|Mme|Mlle|Hr|Fr|z\.B|bzw|usw|[A-HJ-Z]|(?:[A-Z]\.)+[A-Z])\.$/
/** A quotation up to this long stays on one page. A speech longer than that may be cut between two of its sentences. */
const LONGEST_QUOTE = 400

export function sentencesOf(text: string): string[] {
  const whole = [...text.matchAll(WHOLE)].map(({ index, 0: found }) => [index, index + found.length] as const)
  const out: string[] = []
  let from = 0
  for (const { index, 0: end } of text.matchAll(ENDS)) {
    const to = index + end.length
    if (to >= text.length) break
    if (whole.some(([a, b]) => index > a && to < b)) continue
    // "Stop!" she said. "Etc. and so on": the sentence goes on in a small letter.
    if (/^["'“‘(*]*\p{Ll}/u.test(text.slice(to)) || SHORT_FORMS.test(text.slice(from, index + 1))) continue
    out.push(text.slice(from, to))
    from = to
  }
  out.push(text.slice(from))
  return out.filter(piece => piece.trim())
}

/** Which of these sentences begin inside a quotation that an earlier one opened. */
function insideQuotes(sentences: readonly string[]): boolean[] {
  const inside: boolean[] = []
  let close = ''
  let since = 0
  let length = 0
  sentences.forEach((sentence, n) => {
    inside.push(!!close)
    if (close) length += sentence.length
    for (let i = 0; i < sentence.length; i++) {
      const mark = sentence[i]!
      if (!close) {
        close = ({ '“': '”', '„': '“', '«': '»', '「': '」', '『': '』', '"': '"', '‘': '’' } as Record<string, string>)[mark] ?? ''
        if (close) { since = n; length = sentence.length - i }
      // The mark that closes ‘ is also the one in "don’t" and "the dogs’ tails".
      } else if (mark === close && (mark !== '’' || /[.,!?…\u2014-]/.test(sentence[i - 1] ?? ''))) {
        close = ''
        if (length > LONGEST_QUOTE) for (let one = since + 1; one <= n; one++) inside[one] = false
      }
    }
  })
  // One that never closes is a slip of the pen, or a speech that goes on in the next paragraph.
  if (close) for (let one = since + 1; one < inside.length; one++) inside[one] = false
  return inside
}

const middle = (numbers: number[]) => numbers.sort((a, b) => a - b)[numbers.length >> 1] ?? 0
const LIST_LINE = /^\s*(?:[•*–-]|\d+[.)])\s+\S/

/** A text copied from a book or a PDF often has a line break at the end of every printed line. They mean nothing. */
function printedLines(blocks: readonly string[][]): boolean {
  const later = blocks.flatMap(lines => lines.slice(1))
  const full = blocks.flatMap(lines => lines.slice(0, -1).map(line => line.trim().length))
  return later.length >= 2 && middle(full) >= 45 && !later.some(line => LIST_LINE.test(line))
    && later.filter(line => /^\s{0,1}["'“‘(]*\p{Ll}/u.test(line)).length / later.length > 0.3
}

/** Short lines that mostly run on past their end are a poem. Short lines that each end a sentence are people talking. */
function looksLikeVerse(blocks: readonly string[][]): boolean {
  const lines = blocks.flat().map(line => line.trim())
  if (lines.length < 4 || lines.length < blocks.length * 1.8) return false
  const share = (test: (line: string) => boolean) => lines.filter(test).length / lines.length
  const verses = blocks.length > 1 && blocks.filter(one => one.length > 2).length > blocks.length / 2
  return share(line => line.length <= 65) > 0.85 && share(line => LIST_LINE.test(line)) < 0.3 && share(line => /[.!?]["'”’]?$/.test(line)) < (verses ? 0.9 : 0.6)
}

export function readPassage(text: string, form?: PassageForm): Passage {
  const clean = text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/^(?:[ ]*\n)+|\s+$/g, '')
  const spaced = /\n[ ]*\n/.test(clean)
  let parts = clean.split(/\n(?:[ ]*\n)+/).map(part => part.split('\n').filter(line => line.trim()))
  const printed = form !== 'poem' && printedLines(parts)
  const kind: PassageForm = form ?? (!printed && looksLikeVerse(parts) ? 'poem' : 'prose')
  if (printed) {
    const width = middle(parts.flatMap(lines => lines.slice(0, -1).map(line => line.length)))
    parts = parts.flatMap(lines => {
      const joined: string[] = []
      lines.forEach((line, i) => {
        const last = lines[i - 1]
        // With no empty lines between paragraphs, a short line that ends a sentence ends its paragraph.
        const starts = !last || (!spaced && last.length < width * 0.75 && /[.!?:]["'”’)]?$/.test(last.trim()))
        if (starts) joined.push(line.trim())
        else joined.push(`${joined.pop()!.replace(/(\p{L})-$/u, '$1\u00ad')}${/\p{L}-$/u.test(last.trim()) ? '' : ' '}${line.trim()}`)
      })
      return joined.map(one => [one])
    })
  // Without empty lines anywhere, every line is a paragraph of its own.
  } else if (kind === 'prose' && !spaced) parts = parts.flat().map(line => [line])

  const passage: Passage = { form: kind, blocks: [], pieces: [] }
  let line = 1
  const add = (is: PassageBlock['kind'], pieces: readonly string[], held: readonly boolean[] = []) => {
    const from = passage.pieces.length
    const block = passage.blocks.length
    pieces.forEach((piece, i) => passage.pieces.push({ text: piece, block, held: held[i] ?? false }))
    passage.blocks.push({ kind: is, from, to: passage.pieces.length, ...(kind === 'poem' && is === 'lines' ? { line } : {}) })
    if (kind === 'poem' && is === 'lines') line += pieces.length
  }
  for (const lines of parts) {
    let rest = lines
    if (/^\s*#{1,6}\s+\S/.test(rest[0] ?? '')) {
      add('heading', [rest[0]!.replace(/^\s*#+\s+/, '').trim()])
      rest = rest.slice(1)
    }
    if (!rest.length) continue
    if (kind === 'poem' || rest.length > 1) add('lines', rest.map(one => one.trimEnd()))
    else {
      const sentences = sentencesOf(rest[0]!.trim())
      add('words', sentences, insideQuotes(sentences))
    }
  }
  return passage
}

/** A page may begin with this piece: not inside a quotation, and not right after a heading. */
const mayStart = ({ blocks, pieces }: Passage, at: number) =>
  !pieces[at]!.held && blocks[pieces[at - 1]!.block]!.kind !== 'heading'
const startsBlock = ({ blocks, pieces }: Passage, at: number) => blocks[pieces[at]!.block]!.from === at

/**
 * The first piece of every page. `fits` says whether the pieces from one up to another have room on one page. A page
 * ends with a paragraph or a verse where one ends near its foot, else with a sentence. A piece larger than a page gets
 * one of its own. A last page with a line or two on it takes some from the page before.
 */
export function cutPages(passage: Passage, fits: (from: number, to: number) => boolean): number[] {
  const { pieces, form } = passage
  const count = pieces.length
  const sizes = [0]
  for (const { text } of pieces) sizes.push(sizes.at(-1)! + text.length + 1)
  const share = (from: number, at: number, to: number) => (sizes[at]! - sizes[from]!) / (sizes[to]! - sizes[from]!)
  const starts = [0]
  let guess = 8
  for (let from = 0; from < count;) {
    let low = from + 1
    let high = count
    while (low < high) {
      const at = Math.min(high, Math.max(low + 1, high === count ? low + guess : (low + high + 1) >> 1))
      if (fits(from, at)) { low = at; if (high === count) guess *= 2 } else high = at - 1
    }
    guess = Math.max(4, low - from)
    let to = low
    if (to < count) {
      const near = form === 'poem' ? 0.45 : 0.88
      const breaks = Array.from({ length: to - from }, (_, i) => to - i).filter(at => mayStart(passage, at))
      to = breaks.find(at => startsBlock(passage, at) && share(from, at, low) >= near) ?? breaks[0] ?? to
      starts.push(to)
    }
    from = to
  }
  const last = starts.at(-1)!
  const before = starts.at(-2)
  if (before !== undefined && share(before, last, count) > 0.74) {
    const breaks = Array.from({ length: last - before - 1 }, (_, i) => before + 1 + i)
      .filter(at => mayStart(passage, at) && share(before, at, count) >= 0.5 && fits(at, count))
    const even = breaks.find(at => startsBlock(passage, at) && share(before, at, count) < 0.68) ?? breaks[0]
    if (even !== undefined) starts[starts.length - 1] = even
  }
  return starts
}

/** Letters across and lines down of a page of reading, at Syntax's usual size. */
export const SCREENS = { phone: { across: 37, down: 18 }, desk: { across: 64, down: 17 } } as const
const WIDE = /[\u1100-\u11FF\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60]/g
const lettersOf = (text: string) => text.length + (text.match(WIDE)?.length ?? 0)

/** About how many pages a text is on a phone or a computer. A title takes three lines of the first. */
export function pagesOn(screen: keyof typeof SCREENS, passage: Passage, titled = false): number {
  const { across, down } = SCREENS[screen]
  return cutPages(passage, (from, to) => {
    let lines = from === 0 && titled ? 3 : 0
    for (const block of passage.blocks) {
      const inside = passage.pieces.slice(Math.max(from, block.from), Math.min(to, block.to))
      if (!inside.length) continue
      lines += 0.6 + (block.kind === 'lines'
        ? inside.reduce((sum, { text }) => sum + Math.ceil(lettersOf(text) / across), 0)
        : Math.ceil(inside.reduce((sum, { text }) => sum + lettersOf(text), 0) / across))
    }
    return lines <= down + 0.6
  }).length
}

/** "412 words". Chinese and Japanese are counted in characters, as their readers do. */
export function lengthSaid(text: string): string {
  const wide = text.match(WIDE)?.length ?? 0
  const count = wide > text.length / 3 ? wide : text.match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0
  return `${count} ${wide > text.length / 3 ? 'characters' : count === 1 ? 'word' : 'words'}`
}

export interface MarkedPart { piece: number; from: number; to: number }

/** Where these words stand in the passage, or null. Kinds of quotes and dashes, line breaks, "/" between lines and marks for bold do not matter. */
export function findWords({ pieces }: Passage, words: string): MarkedPart[] | null {
  const same = (text: string) => {
    const letters: string[] = []
    const at: number[] = []
    for (let i = 0; i < text.length; i++) {
      const letter = text[i]!
      if (/[*`\u00ad]/.test(letter)) continue
      const plain = /[“”„«»]/.test(letter) ? '"' : /[‘’]/.test(letter) ? "'" : /[–\u2014-]/.test(letter) ? '-' : /[\s/]/.test(letter) ? ' ' : letter.toLowerCase()
      if (plain === ' ' && (!letters.length || letters.at(-1) === ' ')) continue
      letters.push(plain[0]!)
      at.push(i)
    }
    return { letters: letters.join(''), at }
  }
  let whole = ''
  const owner: { piece: number; at: number }[] = []
  pieces.forEach(({ text }, piece) => {
    const { letters, at } = same(`${text.trimEnd()} `)
    whole += letters
    owner.push(...at.map(one => ({ piece, at: one })))
  })
  const wanted = same(words.trim().replace(/^["'“‘]+(?=.*["'”’]$)|(?:\.{3}|…)$/g, '')).letters.trim()
  if (!wanted) return null
  let start = whole.indexOf(wanted)
  // The last mark of a quoted line is often changed to fit the sentence it is quoted in.
  const trimmed = wanted.replace(/["'.,;:!?]+$/, '')
  if (start < 0 && trimmed.length > 3) start = whole.indexOf(trimmed)
  if (start < 0) return null
  const end = start + (whole.startsWith(wanted, start) ? wanted : trimmed).length - 1
  const parts: MarkedPart[] = []
  for (let i = start; i <= end; i++) {
    const { piece, at } = owner[i]!
    const last = parts.at(-1)
    if (last?.piece === piece) last.to = at + 1
    else parts.push({ piece, from: at, to: at + 1 })
  }
  return parts
}
