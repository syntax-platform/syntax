// Where each word a voice says stands on the page, and what in the program or the picture it speaks of.
import type { AloudSentence } from '@syntax-platform/course/aloud'

export interface ScreenWord { text: string; range: Range; /** The word without the comma or full stop after it. */ bare: Range }

const PARTS = '.sx-page-text, .sx-page-prompt'
const BLOCK = 'p, li, h3, h4, td, th, blockquote, div'
const SILENT = '.sx-page-title, .sx-code-panel, .sx-lesson-output, .sx-lesson-table, .sx-page-said, .sx-sr, .sx-sr-only, button, pre'
const SUM = '.katex'

const textIn = (root: Element, silent?: string): Text[] => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const found: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (!silent || !node.parentElement?.closest(silent)) found.push(node)
  }
  return found
}

function rangeOf(nodes: readonly Text[], from: number, to: number): Range {
  const range = document.createRange()
  let at = 0
  for (const node of nodes) {
    const end = at + node.data.length
    if (from >= at && from < end) range.setStart(node, from - at)
    if (to > at && to <= end) range.setEnd(node, to - at)
    at = end
  }
  return range
}

/** What is read out of a page, as it stands there. A sum is one sign, $, and what touches it is one word with it. */
export function wordsOn(page: Element): ScreenWord[] {
  const words: ScreenWord[] = []
  for (const part of page.querySelectorAll(PARTS)) {
    let now: ScreenWord | null = null, block: Element | null = null, sum: Element | null = null
    const ends = () => { now = null }
    for (const node of textIn(part, SILENT)) {
      const parent = node.parentElement!, stands = parent.closest(BLOCK)
      if (stands !== block) { ends(); block = stands }
      const inSum = parent.closest(SUM)
      if (inSum) {
        if (inSum === sum) continue
        sum = inSum
        // A long sum is set in several pieces, so that it can break.
        if (now && (now as ScreenWord).text.endsWith('$')) { (now as ScreenWord).range.setEndAfter(inSum); (now as ScreenWord).bare.setEndAfter(inSum); continue }
        if (!now) {
          const range = document.createRange()
          range.selectNode(inSum)
          now = { text: '$', range, bare: range.cloneRange() }
          words.push(now)
        } else { now.text += '$'; now.range.setEndAfter(inSum); now.bare.setEndAfter(inSum) }
        continue
      }
      if (parent.closest('[aria-hidden="true"]')) continue
      for (const { 0: piece, index } of node.data.matchAll(/[\s\u00a0]+|[^\s\u00a0]+/g)) {
        if (/^[\s\u00a0]/.test(piece)) { ends(); continue }
        const end = index + piece.length, sense = piece.replace(/[.,;:!?]+$/, '').length
        if (now) {
          const word: ScreenWord = now
          word.text += piece
          word.range.setEnd(node, end)
          if (sense) word.bare.setEnd(node, index + sense)
        } else {
          const [range, bare] = [document.createRange(), document.createRange()]
          range.setStart(node, index); range.setEnd(node, end)
          bare.setStart(node, index); bare.setEnd(node, index + (sense || piece.length))
          now = { text: piece, range, bare }
          words.push(now)
        }
      }
    }
  }
  return words
}

const plain = (text: string) => text.replace(/\$[^$]+\$/g, '$').replace(/[*`\u2060_]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, '').toLowerCase()
/** So many words of the page may be something the voice leaves out. */
const LEFT_OUT = 60

/** For each word of each sentence, where it stands on the page. The voice and the page have the same words in the same order. */
export function placesOf(sentences: readonly Pick<AloudSentence, 'words'>[], words: readonly ScreenWord[]): (ScreenWord | null)[][] {
  const on = words.map(({ text }) => plain(text))
  let at = 0
  return sentences.map(({ words: said }) => said.map(({ seen }) => {
    const wanted = plain(seen)
    for (let i = at; i < Math.min(on.length, at + LEFT_OUT); i++) if (on[i] === wanted) { at = i + 1; return words[i]! }
    return null
  }))
}

const bare = (word: string) => word.replace(/^[("'“]+|[)"'”.,;:!?]+$/g, '').toLowerCase()
/** What people call a sign, and what it encloses. What comes before the sign is the first group: Safari before 16.4 has no look behind. */
const SIGNS: readonly [name: RegExp, sign: RegExp][] = [
  [/^equals$/, /(^|[^=!<>])=(?!=)/],
  [/^(?:brackets?|parentheses)$/, /\(.*\)/],
  [/^(?:quotes|quotation)$/, /"[^"\n]*"|'[^'\n]*'/],
  [/^colon$/, /:(?=\s*$)/],
]
const signAt = (match: RegExpExecArray | null) => {
  if (!match) return null
  const before = match[1]?.length ?? 0
  return { at: match.index + before, length: match[0].length - before }
}
const PICTURES: readonly [name: RegExp, where: string][] = [
  [/^(?:graph|picture|drawing|diagram|figure|lines|curve)$/, '[data-testid*="graph"], canvas, svg[role="img"], figure'],
  [/^table$/, '.sx-lesson-table, table'],
]

/** What a word speaks of: a part of the program that a pen can go round, or a whole picture to look at. */
export type Shown = { rings: Range } | { looks: Element }
export function pointsAt(page: Element, words: readonly (ScreenWord | null)[]): Map<number, Shown> {
  const found = new Map<number, Shown>()
  const lines = [...page.querySelectorAll('.sx-code-panel .sx-code-line, .sx-code-panel .cm-line')]
  const panels = lines.length ? lines : [...page.querySelectorAll('.sx-code-panel pre, .sx-code-panel code')]
  const programs = panels.map(panel => textIn(panel, '.sx-code-number, .sx-code-pins')).map(nodes => ({ nodes, code: nodes.map(node => node.data).join('') }))
  words.forEach((word, n) => {
    if (!word) return
    const name = bare(word.text)
    const inCode = word.range.startContainer.parentElement?.closest('.sx-code')?.textContent
    const sign = SIGNS.find(([is]) => is.test(name))?.[1]
    for (const { nodes, code } of programs) {
      const hit = inCode ? { at: code.indexOf(inCode), length: inCode.length } : sign ? signAt(sign.exec(code)) : null
      if (!hit || hit.at < 0) continue
      found.set(n, { rings: rangeOf(nodes, hit.at, hit.at + hit.length) })
      return
    }
    const where = PICTURES.find(([is]) => is.test(name))?.[1]
    const picture = where && [...page.querySelectorAll(where)].find(one => one.getBoundingClientRect().width > 120)
    if (picture) found.set(n, { looks: picture })
  })
  return found
}
