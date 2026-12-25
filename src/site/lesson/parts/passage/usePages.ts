// Cuts a passage to the room a page has, by showing it a piece at a time in a copy nobody sees and measuring. The copy
// has the width and the type of the pages themselves, so a page always fits, and is the same page wherever it stands.
import { useLayoutEffect, useState, type RefObject } from 'react'
import { cutPages, type Passage } from '@syntax-platform/course'

/** Room for two pages that face each other. In em, so a reader with larger letters gets one page of a good width. */
export const FACING = '(min-width: 80em) and (min-height: 36em)'
/** A chat, Create and Dev's page of parts are as tall as what is in them, so a page there has a height of its own. */
export const LOOSE = '.sx-player, .sx-parts'
/** Lines on a page: more is a wall of words even on a very tall screen, and fewer is no page. */
const LINES = { most: 24, least: 6, loose: 12 }

/** The size of letter a reader set in their browser. The app has a fixed one, and what is long to read should not. */
function tellLetter() {
  const letter = document.body.appendChild(document.createElement('span'))
  letter.style.fontSize = 'medium'
  const size = parseFloat(getComputedStyle(letter).fontSize)
  letter.remove()
  if (size) document.documentElement.style.setProperty('--letter', `${size / 16}`)
}
tellLetter()

export interface PageCut {
  starts: number[]
  /** A page is a whole number of lines, so two that face each other end level. */
  height: number
  /** The title and what is under it. Where pages face each other it is made up to whole lines. */
  head: number
  /** Pages with one sentence that is taller than they are. They scroll. */
  long: ReadonlySet<number>
}

function showPieces(copy: HTMLElement, passage: Passage, from: number, to: number): void {
  for (const piece of copy.querySelectorAll<HTMLElement>('[data-piece]')) {
    const n = Number(piece.dataset.piece)
    piece.hidden = n < from || n >= to
  }
  for (const block of copy.querySelectorAll<HTMLElement>('[data-block]')) {
    const { from: first, to: end } = passage.blocks[Number(block.dataset.block)]!
    block.hidden = end <= from || first >= to
    block.toggleAttribute('data-goes-on', first < from)
    block.toggleAttribute('data-first', first <= from && from < end)
  }
  const head = copy.querySelector<HTMLElement>('[data-passage-head]')
  if (head) head.hidden = from > 0
}

export function usePages(passage: Passage, view: RefObject<HTMLElement | null>, copy: RefObject<HTMLElement | null>): PageCut | null {
  const [cut, setCut] = useState<PageCut | null>(null)
  useLayoutEffect(() => {
    const [box, text] = [view.current, copy.current]
    if (!box || !text) return
    const loose = box.closest(LOOSE) !== null
    const facing = loose ? null : window.matchMedia?.(FACING)
    let was = ''
    const measure = () => {
      const style = getComputedStyle(text)
      const line = parseFloat(style.lineHeight) || 30
      const { paddingTop, paddingBottom } = getComputedStyle(box)
      const room = box.clientHeight - (parseFloat(paddingTop) || 0) - (parseFloat(paddingBottom) || 0)
      const lines = loose ? LINES.loose : Math.max(LINES.least, Math.min(LINES.most, Math.floor(room / line + 0.02)))
      const now = [lines, text.clientWidth, style.fontSize, line, facing?.matches, document.fonts?.status].join()
      if (now === was) return
      was = now
      const title = text.querySelector<HTMLElement>('[data-passage-head]')
      if (title) { title.hidden = false; title.style.minHeight = '0' }
      const tall = title?.offsetHeight ?? 0
      const head = facing?.matches ? Math.ceil(tall / line - 0.02) * line : tall
      if (title) title.style.minHeight = `${head}px`
      const height = lines * line
      const fits = (from: number, to: number) => {
        showPieces(text, passage, from, to)
        return text.offsetHeight <= height + 1
      }
      const starts = cutPages(passage, fits)
      const long = new Set(starts.filter((from, i) => !fits(from, starts[i + 1] ?? passage.pieces.length)))
      // A text of one page is only as tall as its words.
      setCut({ starts, height: starts.length === 1 ? Math.min(height, text.offsetHeight) : height, head, long })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    let frame = 0
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    const watch = new ResizeObserver(later)
    watch.observe(box)
    void document.fonts?.ready.then(later)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [passage, view, copy])
  return cut
}
