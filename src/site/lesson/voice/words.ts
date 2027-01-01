// The words of a page as a voice reads them: where each stands on the screen, and which part of the program it speaks of.
// What records a page asks for the same list, so word 12 is the same word in both.

export interface ScreenWord { text: string; range: Range; /** The word without the comma or full stop after it. */ bare: Range; block: number }

const BLOCK = 'p, li, h3, h4, td, th, blockquote'
const SILENT = '.sx-page-title, .sx-code-panel, .sx-lesson-output, .sx-lesson-table, .katex, .sx-sr, .sx-sr-only, [aria-hidden="true"], button, pre'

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

/** What is read out of a page: its explanation, or its question. Code, sums and the title are seen and not read. */
export function wordsOn(page: Element): ScreenWord[] {
  const words: ScreenWord[] = []
  let block = 0
  for (const part of page.querySelectorAll('.sx-page-text, .sx-page-prompt')) {
    const blocks = [...part.querySelectorAll(BLOCK)].filter(one => !one.closest(SILENT) && !one.querySelector(BLOCK))
    for (const one of blocks.length ? blocks : [part]) {
      const nodes = textIn(one, SILENT)
      const said = nodes.map(node => node.data).join('')
      for (const { 0: text, index } of said.matchAll(/[^\s\u00a0]+/g)) words.push({ text, range: rangeOf(nodes, index, index + text.length), bare: rangeOf(nodes, index, index + (text.replace(/[.,;:!?]+$/, '').length || text.length)), block })
      block += 1
    }
  }
  return words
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

/** For each word that speaks of something in the program over it, where that stands. */
export function pointsAt(page: Element, words: readonly ScreenWord[]): Map<number, Range> {
  const found = new Map<number, Range>()
  const lines = [...page.querySelectorAll('.sx-code-panel .sx-code-line, .sx-code-panel .cm-line')]
  const panels = lines.length ? lines : [...page.querySelectorAll('.sx-code-panel pre, .sx-code-panel code')]
  const programs = panels.map(panel => textIn(panel, '.sx-code-number, .sx-code-pins')).map(nodes => ({ nodes, code: nodes.map(node => node.data).join('') }))
  words.forEach(({ text, range }, n) => {
    const inCode = (range.startContainer.parentElement)?.closest('.sx-code')?.textContent
    const sign = SIGNS.find(([name]) => name.test(bare(text)))?.[1]
    for (const { nodes, code } of programs) {
      const hit = inCode ? { at: code.indexOf(inCode), length: inCode.length } : sign ? signAt(sign.exec(code)) : null
      if (!hit || hit.at < 0) continue
      found.set(n, rangeOf(nodes, hit.at, hit.at + hit.length))
      break
    }
  })
  return found
}
