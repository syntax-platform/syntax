// Code to read, with its notes inside it. Opening a note lights the part it is about, opens the note under that
// line and lets the rest of the program step back. The box keeps room for its longest note, so nothing under it moves.
import { useEscape } from '../../../core/escape'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { placeNotes, type CodeLanguage, type CodeNote } from '@syntax-platform/course/parts/core/code'
import { useSlide } from '../core/slide'
import type { ReadCode } from './grammars'
import { linesOf, marksShown, withChange, type CodeLine } from './lines'
import { NoteCard } from './NoteCard'
import './code.css'

const GLIDE = 'cubic-bezier(.22, 1, .36, 1)'
/** Where a wide mark's note points: this far in from its start. */
const POINT = 26
/** The note's margin above and below it (code.css). */
const AROUND = 26

/** The program's colours, once its grammar is here. Until then it is plain, in the same place. */
export function useReader(language: CodeLanguage | undefined): ReadCode | null {
  const [reader, setReader] = useState<{ language: CodeLanguage; read: ReadCode } | null>(null)
  useEffect(() => {
    if (!language || language === 'text') return
    let gone = false
    // Colour is a help, not the lesson: if it cannot be fetched the code is still there to read.
    import('./grammars').then(all => all.readerFor(language)).then(read => { if (!gone) setReader({ language, read }) }, () => undefined)
    return () => { gone = true }
  }, [language])
  return reader && reader.language === language ? reader.read : null
}

/** A piece of a line in the program's colours. */
export const Bits = ({ bits }: { bits: CodeLine['runs'][number]['bits'] }) => <span>{bits.map((bit, i) => <span key={i} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>

export interface CodeViewProps {
  code: string
  language?: CodeLanguage
  notes?: readonly CodeNote[]
  /** The first note is open from the start, and room is kept for the longest. */
  opened?: boolean
  /** Left and Right step through the notes from anywhere on the page. */
  pageKeys?: boolean
}

export function CodeView({ code, language, notes = [], opened = false, pageKeys = false }: CodeViewProps) {
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const sizer = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<number | null>(opened && notes.length ? 0 : null)
  const [changed, setChanged] = useState(false)
  const read = useReader(language)

  const still = useMemo(() => placeNotes(code, notes), [code, notes])
  const now = useMemo(() => (changed && open !== null ? withChange(code, still, open) : { code, placed: still }), [changed, code, open, still])
  const pieces = useMemo(() => read?.(now.code) ?? [], [now.code, read])
  const lines = useMemo(() => linesOf(now.code, pieces, marksShown(now.placed, open)), [now, open, pieces])
  const active = now.placed.find(note => note.index === open)

  const show = (index: number | null) => {
    setOpen(index)
    setChanged(false)
  }
  const step = (by: number) => {
    const next = open === null ? (by > 0 ? 0 : notes.length - 1) : open + by
    if (next >= 0 && next < notes.length) show(next)
  }

  useSlide(root, '.sx-code-line', GLIDE)

  useLayoutEffect(() => {
    const body = root.current
    if (!body) return
    const fit = () => {
      const open = card.current ? card.current.offsetHeight + AROUND : 0
      room.current?.style.setProperty('--keeps', `${Math.max(0, (sizer.current?.offsetHeight ?? 0) - open)}px`)
      const mark = body.querySelector<HTMLElement>('.sx-code-mark[data-open]')
      const marks = body.querySelectorAll<HTMLElement>('.sx-code-mark[data-open]')
      const box = [...(marks[marks.length - 1] ?? mark)?.getClientRects() ?? []].at(-1)
      const into = card.current?.getBoundingClientRect()
      if (!box || !into) return
      const at = Math.min(box.left + POINT, box.left + box.width / 2) - into.left
      card.current!.style.setProperty('--at', `${Math.min(Math.max(at, 20), into.width - 20)}px`)
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(fit)
    watch.observe(body)
    if (sizer.current) watch.observe(sizer.current)
    if (card.current) watch.observe(card.current)
    return () => watch.disconnect()
  }, [open, changed, lines])

  // A note opened further down, or up, is brought into view.
  const openWas = useRef(open)
  useEffect(() => {
    if (openWas.current === open) return
    openWas.current = open
    card.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [open])

  // Notes that go with the page's own keys are a part of the page, and not something open on it.
  useEscape(!pageKeys && open !== null, () => show(null))
  const onKey = (event: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; preventDefault(): void }) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      step(event.key === 'ArrowRight' ? 1 : -1)
    }
  }
  const onKeyNow = useRef(onKey)
  onKeyNow.current = onKey
  useEffect(() => {
    if (!pageKeys) return
    const listen = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (event.defaultPrevented || root.current?.closest('[aria-hidden=true]') || target?.closest('input, textarea, [contenteditable="true"], [role="menu"], [role="dialog"]')) return
      onKeyNow.current(event)
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [pageKeys])

  const digits = String(lines.length).length
  return (
    <div className="sx-code-panel" data-notes={notes.length ? '' : undefined} data-open={active ? '' : undefined}
      data-many={(active && active.lastLine > active.firstLine) || undefined}
      style={{ '--digits': digits, '--count': lines.length, '--letters': Math.max(...now.code.split('\n').map(line => line.length)) } as CSSProperties} role="group" aria-label="Program code"
      onKeyDown={pageKeys ? undefined : onKey}>
      <div ref={root} className="sx-code-body">
        {lines.map(line => {
          const pins = now.placed.filter(note => note.lastLine === line.number)
          const lit = !!active && line.number >= active.firstLine && line.number <= active.lastLine
          return (
            <Fragment key={line.number}>
              <div className="sx-code-line" data-lit={lit || undefined} style={{ '--indent': line.indent, '--pins': pins.length } as CSSProperties}>
                <span className="sx-code-number" aria-hidden="true">{line.number}</span>
                <code>
                  {line.runs.map((run, i) => {
                    const words = run.bits.map((bit, j) => bit.tone ? <span key={j} className={`sx-tok-${bit.tone}`}>{bit.text}</span> : bit.text)
                    if (run.mark === undefined) return <Fragment key={i}>{words}</Fragment>
                    const at = run.mark
                    return (
                      <span key={`${i}-${at === open && changed}`} className="sx-code-mark" data-open={at === open || undefined}
                        data-changed={(at === open && changed) || undefined} onClick={() => show(at === open ? null : at)}>{words}</span>
                    )
                  })}
                  {line.empty ? '\n' : null}
                  {pins.length ? (
                    <span className="sx-code-pins">
                      {pins.map(({ index }) => (
                        <button key={index} type="button" className="sx-code-pin" data-testid={`code-pin-${index + 1}`} aria-expanded={index === open}
                          aria-label={`Note ${index + 1}, line ${line.number}`} onClick={() => show(index === open ? null : index)}>
                          <span>{index + 1}</span>
                        </button>
                      ))}
                    </span>
                  ) : null}
                </code>
              </div>
              {active?.lastLine === line.number ? (
                <NoteCard key={active.index} ref={card} note={active.note} changed={changed} onChange={() => setChanged(on => !on)} />
              ) : null}
            </Fragment>
          )
        })}
        <div ref={room} className="sx-code-spare" />
        {opened ? (
          <div ref={sizer} className="sx-code-sizer" aria-hidden="true" inert>
            {notes.map((note, i) => <NoteCard key={i} note={note} changed onChange={() => undefined} />)}
          </div>
        ) : null}
      </div>
      {notes.length > 1 ? (
        <div className="sx-code-steps">
          <button type="button" className="sx-key-tool" aria-label="Previous Note" data-testid="code-previous" disabled={open === 0} onClick={() => step(-1)}>
            <span><ChevronLeft aria-hidden="true" /></span>
          </button>
          <span className="sx-code-count">{open === null ? `${notes.length} notes` : `${open + 1} of ${notes.length}`}</span>
          <button type="button" className="sx-key-tool" aria-label="Next Note" data-testid="code-next" disabled={open === notes.length - 1} onClick={() => step(1)}>
            <span><ChevronRight aria-hidden="true" /></span>
          </button>
        </div>
      ) : null}
      <p className="sx-sr" role="status">{active ? `Note ${active.index + 1} of ${notes.length}, line ${active.firstLine}. ${active.note.say}` : ''}</p>
    </div>
  )
}
