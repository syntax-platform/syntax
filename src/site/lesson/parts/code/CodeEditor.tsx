// The editor a learner writes in: CodeMirror 6 with the lesson's own colours, its notes in the code, and only
// the learner's part open to change. It is fetched the first time a page needs it.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { closeBrackets, closeBracketsKeymap, insertBracket } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascriptLanguage, typescriptLanguage } from '@codemirror/lang-javascript'
import { pythonLanguage } from '@codemirror/lang-python'
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import type { RunLanguage } from '@syntax-platform/course/parts/code/run'
import type { CodeNote } from '@syntax-platform/course/parts/core/code'
import { Rich } from '../core/Rich'
import { byPage, markStopped, minePart, notesField, onlyMine, openNote, type NotesState } from './editorNotes'
import { codeTones } from './grammars'
import { NoteCard } from './NoteCard'

export interface EditorHandle {
  focus(): void
  /** Puts other code in the learner's part. It can be undone. */
  replace(code: string): void
  /** Types a symbol or a word for a thumb. */
  type(piece: string): void
  blur(): void
}

export interface CodeEditorProps {
  ref?: Ref<EditorHandle>
  language: RunLanguage
  above?: string
  below?: string
  /** What the learner's part starts with. Later changes go through `replace`, so none can overtake the typing. */
  code: string
  notes: readonly CodeNote[]
  readOnly: boolean
  /** Why the last run stopped, and on which line of the whole program. */
  stopped: { line: number; why: string } | null
  /** False while the lesson itself is saying why. */
  sayWhy: boolean
  labelledBy: string
  onChange(code: string): void
  onRun(): void
  onFocus(here: boolean): void
}

const POINT = 26

export default function CodeEditor({ ref, language, above = '', below = '', code, notes, readOnly, stopped, sayWhy, labelledBy, onChange, onRun, onFocus }: CodeEditorProps) {
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [noteAt, setNoteAt] = useState<HTMLElement | null>(null)
  const [stoppedAt, setStoppedAt] = useState<HTMLElement | null>(null)
  const [state, setState] = useState<Pick<NotesState, 'open' | 'standing'>>({ open: null, standing: [] })
  const now = useRef({ onChange, onRun, onFocus })
  now.current = { onChange, onRun, onFocus }

  const [made] = useState(() => {
    const head = above ? `${above}\n` : ''
    const mine = minePart(head.length, head.length + code.length)
    const field = notesField(notes, mine, {
      note: (at, here) => setNoteAt(was => (here ? at : was === at ? null : was)),
      stopped: (at, here) => setStoppedAt(was => (here ? at : was === at ? null : was)),
      onPin: index => made.view.dispatch({ effects: openNote.of(made.view.state.field(field).open === index ? null : index) }),
    })
    const locked = new Compartment()
    const tongue = new Compartment()
    const partOf = (at: EditorState) => at.sliceDoc(at.field(mine).from, at.field(mine).to)
    const run = () => {
      now.current.onRun()
      return true
    }
    const view = new EditorView({
      state: EditorState.create({
        doc: `${head}${code}${below ? `\n${below}` : ''}`,
        selection: { anchor: head.length + code.length },
        extensions: [
          mine, onlyMine(mine), field,
          lineNumbers(), history(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(),
          // The line being written stays clear of the row of keys that stands over the page's foot on a phone.
          EditorView.scrollMargins.of(() => ({ top: 24, bottom: 96 })),
          EditorView.lineWrapping, EditorState.tabSize.of(language === 'python' ? 4 : 2), indentUnit.of(language === 'python' ? '    ' : '  '),
          tongue.of(language === 'python' ? pythonLanguage : language === 'typescript' ? typescriptLanguage : language === 'html' ? [] : javascriptLanguage),
          syntaxHighlighting(codeTones),
          locked.of(EditorState.readOnly.of(readOnly)),
          keymap.of([
            { key: 'Mod-Enter', run },
            // Select All takes the learner's part, which is the part that can be changed.
            { key: 'Mod-a', run: ({ state: at, dispatch }) => (dispatch(at.update({ selection: { anchor: at.field(mine).from, head: at.field(mine).to } })), true) },
            ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
          ]),
          EditorView.contentAttributes.of({
            'aria-labelledby': labelledBy, 'aria-describedby': `${labelledBy}-keys`,
            autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-testid': 'code-input',
          }),
          EditorView.updateListener.of(update => {
            if (update.focusChanged) now.current.onFocus(update.view.hasFocus)
            const next = update.state.field(field)
            if (next !== update.startState.field(field)) setState({ open: next.open, standing: next.standing })
            if (update.docChanged && partOf(update.state) !== partOf(update.startState)) now.current.onChange(partOf(update.state))
          }),
          EditorView.domEventHandlers({
            click(event, from) {
              const mark = (event.target as HTMLElement).closest<HTMLElement>('.sx-code-mark')
              // On fixed code a press opens the note. In the learner's part it places the cursor, as anywhere.
              if (mark?.closest('.sx-code-fixed')) from.dispatch({ effects: openNote.of(Number(mark.dataset.note)) })
            },
          }),
        ],
      }),
    })
    return { view, mine, field, locked, tongue, partOf }
  })
  const { view, mine, field, locked, tongue, partOf } = made

  // Before the page is painted, or it would be seen without its program.
  useLayoutEffect(() => {
    root.current!.append(view.dom)
    view.requestMeasure()
    setState(view.state.field(field))
    return () => view.dom.remove()
  }, [field, view])

  const replace = (next: string) => {
    if (partOf(view.state) === next) return
    const { from, to } = view.state.field(mine)
    view.dispatch({ changes: { from, to, insert: next }, selection: { anchor: from + next.length }, annotations: byPage.of(true) })
  }
  useEffect(() => {
    if (language === 'html') import('./htmlLanguage').then(({ htmlLanguage }) => view.dispatch({ effects: tongue.reconfigure(htmlLanguage) }), () => undefined)
  }, [language, tongue, view])
  useEffect(() => {
    view.dispatch({ effects: locked.reconfigure(EditorState.readOnly.of(readOnly)) })
  }, [locked, readOnly, view])
  useEffect(() => {
    view.dispatch({ effects: markStopped.of(stopped ? { line: stopped.line, say: sayWhy } : null) })
    // Where the box scrolls, that line is brought into it. Only the box: the page stays where it is.
    const box = root.current
    if (!box || !stopped || stopped.line > view.state.doc.lines) return
    const line = view.lineBlockAt(view.state.doc.line(stopped.line).from)
    const over = view.documentTop + line.top - box.getBoundingClientRect().top
    const under = over + line.height - box.clientHeight
    if (over < 0) box.scrollTop += over
    else if (under > 0) box.scrollTop += under
  }, [sayWhy, stopped, view])

  useImperativeHandle(ref, () => ({
    focus: () => view.focus(),
    replace,
    blur: () => view.contentDOM.blur(),
    type(piece) {
      const { state } = view
      const { from } = state.selection.main
      const word = /^\w/.test(piece)
      const apart = word && /\w/.test(state.sliceDoc(Math.max(0, from - 1), from)) ? ' ' : ''
      const paired = word ? null : insertBracket(state, piece)
      view.dispatch(paired ?? state.update(state.replaceSelection(apart + piece), { userEvent: 'input.type', scrollIntoView: true }))
      view.focus()
    },
  }))

  const open = state.standing.find(note => note.index === state.open && note.shown)
  const readable = state.standing.filter(note => note.shown)
  const place = open ? readable.indexOf(open) : -1
  const show = (index: number | null) => view.dispatch({ effects: openNote.of(index) })
  const changed = !!open?.note.try && view.state.sliceDoc(open.from, open.to) === open.note.try.put && open.words !== open.note.try.put
  const part = view.state.field(mine)
  const canEdit = !readOnly && !!open && open.to >= part.from && open.from <= part.to
  const inside = !!open && open.from >= part.from && open.to <= part.to

  useEffect(() => {
    if (!noteAt || !card.current) return
    const point = () => {
      const marks = view.dom.querySelectorAll<HTMLElement>('.sx-code-mark[data-open]')
      const box = [...(marks[marks.length - 1]?.getClientRects() ?? [])].at(-1)
      const into = card.current?.getBoundingClientRect()
      if (box && into) card.current!.style.setProperty('--at', `${Math.min(Math.max(Math.min(box.left + POINT, box.left + box.width / 2) - into.left, 20), into.width - 20)}px`)
      view.requestMeasure()
    }
    point()
    card.current.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(point)
    watch.observe(card.current)
    return () => watch.disconnect()
  }, [noteAt, view])

  return (
    <div ref={root} className="sx-code-editor" data-open={open ? '' : undefined}
      data-many={(open && view.state.doc.lineAt(open.from).number < view.state.doc.lineAt(open.to).number) || undefined}>
      <p id={`${labelledBy}-keys`} className="sx-sr">Tab indents. Press Escape, then Tab, to leave the editor.</p>
      {open && noteAt ? createPortal(
        <NoteCard key={open.index} ref={card} note={open.note} changed={changed}
          onChange={inside && !readOnly ? () => view.dispatch({ changes: { from: open.from, to: open.to, insert: changed ? open.words : open.note.try!.put } }) : undefined}>
          <div className="sx-code-foot">
            {canEdit ? (
              <button type="button" className="sx-code-swap" data-testid="code-edit-here" onClick={() => {
                view.dispatch({ selection: { anchor: Math.min(open.to, part.to) } })
                view.focus()
              }}>Edit This Line</button>
            ) : null}
            <span className="sx-code-walk">
              {readable.length > 1 ? (
                <>
                  <button type="button" className="sx-code-tool" aria-label="Previous Note" disabled={place === 0} onClick={() => show(readable[place - 1]!.index)}><ChevronLeft aria-hidden="true" /></button>
                  <span className="sx-code-count">{place + 1} of {readable.length}</span>
                  <button type="button" className="sx-code-tool" aria-label="Next Note" data-testid="code-next" disabled={place === readable.length - 1} onClick={() => show(readable[place + 1]!.index)}><ChevronRight aria-hidden="true" /></button>
                </>
              ) : null}
              <button type="button" className="sx-code-tool" aria-label="Close Note" data-testid="code-close" onClick={() => show(null)}><X aria-hidden="true" /></button>
            </span>
          </div>
        </NoteCard>, noteAt) : null}
      {stopped && sayWhy && stoppedAt ? createPortal(<p className="sx-code-why" data-testid="code-why"><Rich text={stopped.why} /></p>, stoppedAt) : null}
      <p className="sx-sr" role="status">{open ? `Note on line ${view.state.doc.lineAt(open.from).number}. ${open.note.say}` : ''}</p>
    </div>
  )
}
