// The way back to a passage from a question after it. On a computer it stays where it was read, as the left page of an
// open book, with the question facing it. On a phone it is a sheet, which scrolls. In both a line has the words it had.
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { findWords, isStudied, marksOf, passageBefore, readPassage, type MarkedPart, type PageDoc, type PassageInput } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { Sheet } from '../../../ui/sheet'
import { useMedia } from '../../../ui/useMedia'
import { Rich } from '../core/Rich'
import { Leaves, placeSaid, type Opened } from './Leaves'
import { PassageHead, PassageText, Words } from './PassageText'
import './passage.css'

/** These take the whole width themselves, so the passage comes over them. */
const WIDE = new Set(['plot', 'change-and-see', 'solve-clues', 'write-code', 'read-code'])

interface Book { id: string; input: PassageInput; passage: ReturnType<typeof readPassage>; marked: MarkedPart[] }
type Places = RefObject<Map<string, number>>

/** A question opens the passage at its marked words once, and after that where it was left. */
function firstAsk(places: Map<string, number>, { id, marked }: Book): boolean {
  if (!marked.length) return false
  const asked = `${id} ${marked.map(part => `${part.piece}:${part.from}`).join()}`
  const first = !places.has(asked)
  places.set(asked, 1)
  return first
}

/** `leaving` notes the place. A sheet asks for it as it closes, because it is hidden before its words are taken away. */
type Leaving = RefObject<() => void>

function Reading({ book, open, places, leaving }: { book: Book; open: boolean; places: Places; leaving: Leaving }) {
  const words = useRef<HTMLDivElement>(null)
  const { id, input, passage, marked } = book
  const shown = useRef(false)
  useLayoutEffect(() => {
    const box = words.current?.closest<HTMLElement>('.sx-sheet-scroll')
    if (!open || !box || !words.current) { shown.current = false; return }
    const atMark = firstAsk(places.current, book)
    const piece = shown.current && !atMark ? undefined : places.current.get(id)
    const target = atMark ? words.current.querySelector('mark') : piece === undefined ? null : words.current.querySelector(`[data-piece="${piece}"]`)
    if (target) {
      const over = box.clientHeight * 0.3
      const at = target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - (atMark ? over : 8)
      // Words near the top need no scrolling, and the title stays in sight.
      const top = at < over || (!atMark && piece === 0) ? 0 : at
      if (shown.current && !prefersReducedMotion()) box.scrollTo({ top, behavior: 'smooth' })
      else box.scrollTop = top
    }
    shown.current = true
  }, [open, id, book, places])
  useLayoutEffect(() => {
    const [box, text, kept] = [words.current?.closest<HTMLElement>('.sx-sheet-scroll'), words.current, places.current]
    if (!open || !box) return
    const keep = () => {
      const top = box.getBoundingClientRect().top
      const piece = [...text?.querySelectorAll<HTMLElement>('[data-piece]') ?? []].find(one => one.getBoundingClientRect().bottom > top + 12)
      if (piece) kept.set(id, box.scrollTop < 8 ? 0 : Number(piece.dataset.piece))
    }
    leaving.current = keep
    return keep
  }, [open, id, places, leaving])
  return (
    <div ref={words} className="sx-passage-text sx-passage-whole" data-form={passage.form}>
      <PassageHead input={input} untitled />
      <PassageText passage={passage} marked={marked} />
    </div>
  )
}

function Beside({ book, places, onClose }: { book: Book; places: Places; onClose: () => void }) {
  const { id, input, passage, marked } = book
  const [at, setAt] = useState(() => places.current.get(id) ?? 0)
  const [opened, setOpened] = useState<Opened | null>(null)
  const goTo = (piece: number) => {
    places.current.set(id, piece)
    setAt(piece)
  }
  useLayoutEffect(() => { if (firstAsk(places.current, book)) goTo(book.marked[0]!.piece) }, [book])
  const onKeyDown = (event: KeyboardEvent) => {
    const way = event.key === 'ArrowRight' || event.key === 'PageDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'PageUp' ? -1 : 0
    if (!way || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    opened?.turn(way, !(event.target as Element).closest('.sx-leaf'))
  }
  const many = opened !== null && opened.of > 1
  return (
    <aside className="sx-passage-beside" aria-label={input.title ?? 'The Passage'} data-testid="passage-beside" onKeyDown={onKeyDown}>
      <Leaves input={input} passage={passage} marked={marked} across={1} place={at} onPlace={goTo} onOpen={setOpened} />
      <div className="sx-beside-foot">
        {many ? (
          <>
            <button type="button" className="sx-key-tool" aria-label="Page Before" aria-disabled={!opened.canGoBack} data-testid="beside-back" onClick={() => opened.turn(-1, true)}><span><ArrowLeft strokeWidth={2.4} aria-hidden="true" /></span></button>
            <button type="button" className="sx-key-tool" aria-label="Next Page" aria-disabled={!opened.canGoOn} data-testid="beside-next" onClick={() => opened.turn(1, true)}><span><ArrowRight strokeWidth={2.4} aria-hidden="true" /></span></button>
            <p className="sx-beside-place" role="status"><span className="sx-sr-only">Page </span>{placeSaid(opened)}</p>
          </>
        ) : null}
        <button type="button" className="sx-lesson-quiet" data-testid="passage-close" onClick={onClose}>Hide the Text</button>
      </div>
    </aside>
  )
}

/** How much of a long sentence stands before the words a question points at. */
const BEFORE = 60

/** The sentences or lines a question points at, with the words themselves marked. */
function Quoted({ book: { passage, marked } }: { book: Book }): ReactNode {
  const poem = passage.form === 'poem'
  const pieces = [...new Set(marked.map(part => part.piece))]
  return pieces.map((piece, i) => {
    const parts = marked.filter(part => part.piece === piece)
    const { text } = passage.pieces[piece]!
    const first = Math.min(...parts.map(part => part.from))
    const cut = poem || first < BEFORE * 2 || /[$`*[\]]/.test(text) ? 0 : text.indexOf(' ', first - BEFORE) + 1
    const jumps = cut > 0 || (i > 0 && pieces[i - 1] !== piece - 1)
    return (
      <span key={piece} className={poem ? 'sx-passage-line' : undefined}>
        {i && !poem ? ' ' : ''}{jumps ? '… ' : ''}<Words text={text.slice(cut)} marked={parts.map(part => ({ ...part, from: part.from - cut, to: part.to - cut }))} />
      </span>
    )
  })
}

/** The passage a page is about, and what the page points at in it. */
function useBook(pages: readonly PageDoc[] | undefined, page: PageDoc | undefined): Book | null {
  const about = page && page.kind !== 'passage' ? passageBefore(pages ?? [], page.id) : null
  const passage = useMemo(() => {
    const input = about?.input as PassageInput | undefined
    return input ? readPassage(input.text, input.form) : null
  }, [about])
  return useMemo(() => (about && passage ? {
    id: about.id, input: about.input as PassageInput, passage, marked: marksOf(page).flatMap(mark => findWords(passage, mark) ?? []),
  } : null), [about, passage, page])
}

function Card({ book, onOpen }: { book: Book; onOpen: () => void }) {
  const { title } = book.input
  return (
    <button type="button" className="sx-passage-link" data-testid="passage-open" onClick={onOpen}>
      {book.marked.length ? <span className="sx-passage-quote" data-form={book.passage.form}><Quoted book={book} /></span> : null}
      <span className="sx-passage-name"><BookOpen strokeWidth={2.2} aria-hidden="true" /><span>{title ? <Rich text={title} /> : 'The Passage'}</span><span className="sx-passage-do">Open</span></span>
    </button>
  )
}

/** For a lesson in a chat or in Create, which has no room for a pop-up: the card opens the passage's own page. */
export function PassageCard({ pages, page, onOpen }: { pages: readonly PageDoc[]; page: PageDoc; onOpen: (index: number) => void }) {
  const book = useBook(pages, page)
  return book ? <Card book={book} onOpen={() => onOpen(pages.findIndex(one => one.id === book.id))} /> : null
}

interface Look { beside: ReactNode; link: ReactNode }
const NOTHING: Look = { beside: null, link: null }

/** What a lesson shows of the passage a page is about: `beside` stands next to the question, `link` opens it. For the
 *  page being read, and for the one made ready after it. */
export function useLookBack(pages: readonly PageDoc[] | undefined, here: PageDoc | undefined, pageKey: string, ready: PageDoc | undefined): { here: Look; ready: Look } {
  const places = useRef(new Map<string, number>())
  const leaving = useRef(() => {})
  /** What the learner chose on a computer. It holds for the rest of the lesson. */
  const [chosen, setChosen] = useState<boolean | null>(null)
  const [sheetOn, setSheetOn] = useState<string | null>(null)
  const roomy = useMedia('(min-width: 1000px) and (min-height: 501px)')
  const book = useBook(pages, here)
  const nextBook = useBook(pages, ready)

  const look = (page: PageDoc | undefined, book: Book | null, live: boolean): Look => {
    if (!book || !page) return NOTHING
    const stands = roomy && !WIDE.has(page.kind) && (chosen ?? (book.marked.length > 0 || isStudied(book.input)))
    const { title } = book.input
    /** What was pressed goes away, so the keyboard goes on to the passage, or back to the question. */
    const stand = (on: boolean) => {
      flushSync(() => setChosen(on))
      document.querySelector<HTMLElement>(on ? '.sx-passage-beside [data-open]' : '[data-stand=here] .sx-question')?.focus({ preventScroll: true })
    }
    const open = () => (roomy && !WIDE.has(page.kind) ? stand(true) : setSheetOn(pageKey))
    return {
      beside: stands ? <Beside key={book.id} book={book} places={places} onClose={() => stand(false)} /> : null,
      link: stands ? null : (
        <>
          <Card book={book} onOpen={open} />
          <Sheet open={live && sheetOn === pageKey} onClose={() => { leaving.current(); setSheetOn(null) }} title={title ?? 'The Passage'} width="reading" testId="passage-sheet">
            <Reading book={book} open={live && sheetOn === pageKey} places={places} leaving={leaving} />
          </Sheet>
        </>
      ),
    }
  }
  return { here: look(here, book, true), ready: look(ready, nextBook, false) }
}
