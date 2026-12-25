// Cuts a passage to the room it has, by showing it a piece at a time where it stands and measuring. The text is in the
// page once: a page of it is the pieces that are not hidden, so what is measured is what is seen.
import { useLayoutEffect, useState, type RefObject } from 'react'
import { cutPages, type Passage } from '@syntax-platform/course'

/** Lines on a page: more than this on a tall screen is a wall of text again, and fewer is no page. */
const LINES = { most: 19, least: 6, chat: 12 }

export interface PageCut { starts: number[]; room: number }

export function showPieces(words: HTMLElement, passage: Passage, from: number, to: number): void {
  for (const piece of words.querySelectorAll<HTMLElement>('[data-piece]')) {
    const n = Number(piece.dataset.piece)
    piece.hidden = n < from || n >= to
  }
  for (const block of words.querySelectorAll<HTMLElement>('[data-block]')) {
    const { from: first, to: end } = passage.blocks[Number(block.dataset.block)]!
    block.hidden = end <= from || first >= to
    // A paragraph that began on the page before has no space over it.
    block.toggleAttribute('data-goes-on', first < from)
  }
  const head = words.querySelector<HTMLElement>('[data-passage-head]')
  if (head) head.hidden = from > 0
}

/** The height a page of words may have: what the lesson's stage leaves after all else on it. */
function roomFor(root: HTMLElement, words: HTMLElement, foot: HTMLElement): number {
  const line = parseFloat(getComputedStyle(words).lineHeight) || 30
  const stage = root.closest<HTMLElement>('.sx-lesson-stage')
  // In a chat or in Create the lesson is as tall as its page, so there is no room to fill.
  if (!stage || stage.closest('.sx-player')) return line * LINES.chat
  const { paddingTop, paddingBottom } = getComputedStyle(stage)
  const page = root.closest<HTMLElement>('.sx-lesson-page') ?? root
  const over = root.getBoundingClientRect().top - page.getBoundingClientRect().top
  const gap = parseFloat(getComputedStyle(root).rowGap) || 0
  const left = stage.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom) - over - foot.offsetHeight - gap
  return Math.floor(Math.max(line * LINES.least, Math.min(left, line * LINES.most)))
}

export function usePages(passage: Passage, root: RefObject<HTMLElement | null>, words: RefObject<HTMLElement | null>, foot: RefObject<HTMLElement | null>): PageCut | null {
  const [cut, setCut] = useState<PageCut | null>(null)
  useLayoutEffect(() => {
    const [el, text, bar] = [root.current, words.current, foot.current]
    if (!el || !text || !bar) return
    let was = ''
    const measure = () => {
      const style = getComputedStyle(text)
      const room = roomFor(el, text, bar)
      const now = [room, text.clientWidth, style.fontSize, style.lineHeight, document.fonts?.status].join()
      if (now === was) return
      was = now
      const held = text.style.minHeight
      text.style.minHeight = '0'
      const starts = cutPages(passage, (from, to) => {
        showPieces(text, passage, from, to)
        return text.offsetHeight <= room
      })
      text.style.minHeight = held
      setCut({ starts, room })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    let frame = 0
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    const watch = new ResizeObserver(later)
    watch.observe(el.closest('.sx-lesson-stage') ?? el)
    // It is as wide as one letter, so it changes when the reader asks for larger words.
    const letter = el.querySelector('[data-letter]')
    if (letter) watch.observe(letter)
    void document.fonts?.ready.then(later)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [passage, root, words, foot])
  return cut
}
