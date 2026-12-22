// Shows which words of a page an AI changed, on the page itself: the browser paints them (CSS Highlight API), so the
// page's own markup is never touched. A page that was mostly rewritten is not marked: every word would be.
import type { PageDoc } from '@syntax-platform/course'
import { plain } from '@syntax-platform/course/parts/core/text'

const NAME = 'sx-changed'
const MOST = 0.6
// Bare words only: coloured code splits `out.println(` over several elements.
const WORD = /[\p{L}\p{N}]+/gu

function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [plain(value)]
  if (value && typeof value === 'object') return Object.values(value).flatMap(textsOf)
  return []
}

/** Which of `now` is not in `was`, keeping order: the words left out of their longest common run. */
export function newWords(was: readonly string[], now: readonly string[]): number[] {
  const longest = Array.from({ length: was.length + 1 }, () => new Uint16Array(now.length + 1))
  for (let i = was.length - 1; i >= 0; i--) {
    for (let j = now.length - 1; j >= 0; j--) {
      longest[i]![j] = was[i] === now[j] ? longest[i + 1]![j + 1]! + 1 : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!)
    }
  }
  const added: number[] = []
  let i = 0
  for (let j = 0; j < now.length;) {
    if (i < was.length && was[i] === now[j]) { i++; j++ }
    else if (i < was.length && longest[i + 1]![j]! >= longest[i]![j + 1]!) i++
    else added.push(j++)
  }
  return added
}

export function markChanges(page: HTMLElement | null, was: PageDoc): (() => void) | undefined {
  const registry = typeof CSS === 'undefined' ? undefined : (CSS as { highlights?: Map<string, unknown> }).highlights
  if (!page || !registry || typeof Highlight === 'undefined') return
  const places: { word: string; range: Range }[] = []
  for (const part of page.querySelectorAll('.sx-lesson-page')) {
    const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (node.parentElement?.closest('.katex, .cm-editor, svg, [aria-hidden="true"]')) continue
      for (const found of node.textContent!.matchAll(WORD)) {
        const range = new Range()
        range.setStart(node, found.index)
        range.setEnd(node, found.index + found[0].length)
        places.push({ word: found[0], range })
      }
    }
  }
  // In the order a page is read, whatever order its file has.
  const { title, prompt, body, choices, ...rest } = was.input as Record<string, unknown>
  const labels = Array.isArray(choices) ? choices.map(choice => choice?.label) : choices
  const before = textsOf([was.before, title, prompt, body, labels, rest]).join(' ').match(WORD) ?? []
  const added = newWords(before.slice(0, 1500), places.slice(0, 1500).map(({ word }) => word))
  if (!added.length || added.length > places.length * MOST) return
  registry.set(NAME, new Highlight(...added.map(i => places[i]!.range)))
  return () => void registry.delete(NAME)
}
