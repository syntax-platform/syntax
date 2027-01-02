// Where each word a voice says stands on the page. What in the program or the picture it speaks of is in pointing.ts.
import type { AloudSentence } from '@syntax-platform/course/aloud'

export interface ScreenWord { text: string; range: Range; /** The word without the comma or full stop after it. */ bare: Range }

const PARTS = '.sx-page-text, .sx-page-prompt'
const BLOCK = 'p, li, h3, h4, td, th, blockquote, div, .sx-step-note'
const SILENT = '.sx-page-title, .sx-code-panel, .sx-lesson-output, .sx-lesson-table, .sx-page-said, .sx-sr, .sx-sr-only, button:not(.sx-said-part), pre, [data-move=past], [data-move=later]'
const SUM = '.katex'

export const textIn = (root: Element, silent?: string): Text[] => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const found: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (!silent || !node.parentElement?.closest(silent)) found.push(node)
  }
  return found
}

export function rangeOf(nodes: readonly Text[], from: number, to: number): Range {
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

/** The reason beside a sum is written in brackets, and stands there without them. */
const plain = (text: string) => text.replace(/\$[^$]+\$/g, '$').replace(/^\((?=.)|(.)\)(?=[.,;:!?]*$)/g, '$1').replace(/[*`\u2060_]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, '').toLowerCase()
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
