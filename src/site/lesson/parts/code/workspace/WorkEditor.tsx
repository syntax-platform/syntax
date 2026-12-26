// The editor of a workspace: CodeMirror 6 with a state for each file, so every file keeps its own undo, cursor and place.
// It is fetched the first time a page needs it.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, closeCompletion, completionStatus, insertBracket, moveCompletionSelection, selectedCompletionIndex, setSelectedCompletion, startCompletion } from '@codemirror/autocomplete'
import { cursorCharLeft, cursorCharRight, cursorLineDown, cursorLineUp, defaultKeymap, history, historyKeymap, indentMore, indentWithTab } from '@codemirror/commands'
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { search, searchKeymap } from '@codemirror/search'
import { Compartment, EditorState, RangeSet, RangeSetBuilder, StateEffect, StateField, type Extension, type TransactionSpec } from '@codemirror/state'
import { Decoration, drawSelection, EditorView, GutterMarker, gutterLineClass, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, tooltips, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view'
import { FILE_LIMIT } from '@syntax-platform/course/parts/workspace/declaration'
import { prefersReducedMotion } from '../../../../core/theme/reducedMotion'
import { byPage } from '../editorNotes'
import { codeTones } from '../grammars'
import { byThumb } from '../pieces'
import type { Editing } from './editing'

export interface WorkEditorHandle {
  focus(): void
  blur(): void
  /** Puts other code in the files. It can be undone. */
  replace(files: Readonly<Record<string, string>>): void
  type(piece: string): void
  move(way: Way): void
  /** Where the cursor stands in each file. */
  places(): Record<string, number>
  /** Opens a file with the cursor on a line of it. */
  go(file: string, line: number): void
}

export type Way = 'left' | 'right' | 'up' | 'down'
/** Where the last run stopped, and why in plain words. */
export interface Slip { file: string; line: number; from: number; to: number; say: string }

export interface WorkEditorProps {
  ref?: Ref<WorkEditorHandle>
  /** What stands in the files at first. Later changes go through `replace`, so none can overtake the typing. */
  files: readonly { name: string; code: string; locked?: boolean }[]
  open: string
  editing: Editing | null
  /** Where the cursor was left in each file. */
  places?: Readonly<Record<string, number>>
  readOnly: boolean
  /** Drawn at its place in the code until that line is changed, or it is closed. */
  slip: Slip | null
  onSlipGone(): void
  onChange(file: string, code: string): void
  onRun(): void
  onCheck(): void
  onFocus(here: boolean): void
}

interface Marked { from: number; to: number; line: { from: number; to: number }; say: string; indent: number }
const mark = StateEffect.define<Marked | null>()
const markField = StateField.define<Marked | null>({
  create: () => null,
  update(marked, change) {
    for (const effect of change.effects) if (effect.is(mark)) return effect.value
    if (!marked || !change.docChanged) return marked
    const { line } = marked
    if (change.changes.touchesRange(line.from, line.to)) return null
    const to = (at: number) => change.changes.mapPos(at, 1)
    return { ...marked, from: to(marked.from), to: to(marked.to), line: { from: to(line.from), to: to(line.to) } }
  },
  provide: field => [
    EditorView.decorations.compute([field], state => {
      const marked = state.field(field)
      if (!marked) return Decoration.none
      return Decoration.set([
        Decoration.line({ class: 'is-stopped' }).range(marked.line.from),
        ...(marked.to > marked.from ? [Decoration.mark({ class: 'sx-work-slip' }).range(marked.from, marked.to)] : []),
        Decoration.widget({ widget: new Why(marked.say, marked.indent), block: true, side: 1 }).range(marked.line.to),
      ], true)
    }),
    gutterLineClass.compute([field], state => {
      const marked = state.field(field)
      return marked ? RangeSet.of(stoppedNumber.range(marked.line.from)) : RangeSet.empty
    }),
  ],
})
const stoppedNumber = new class extends GutterMarker { elementClass = 'is-stopped' }()

/** The sentence under the line it is about. */
class Why extends WidgetType {
  constructor(readonly say: string, readonly indent: number) { super() }
  eq(other: Why) { return other.say === this.say && other.indent === this.indent }
  toDOM(view: EditorView) {
    const box = document.createElement('div')
    box.className = 'sx-work-why'
    box.dataset.testid = 'work-why'
    box.style.setProperty('--indent', String(this.indent))
    const words = box.appendChild(document.createElement('p'))
    this.say.split('`').forEach((part, i) => {
      if (!part) return
      words.appendChild(i % 2 ? Object.assign(document.createElement('code'), { textContent: part }) : document.createTextNode(part))
    })
    const close = box.appendChild(document.createElement('button'))
    close.type = 'button'
    close.setAttribute('aria-label', 'Close')
    close.textContent = '\u00d7'
    close.onclick = () => {
      view.dispatch({ effects: mark.of(null) })
      view.focus()
    }
    return box
  }
  ignoreEvent() { return true }
}

const MOVES = { left: cursorCharLeft, right: cursorCharRight, up: cursorLineUp, down: cursorLineDown }

/** How many letters stand beside each other. */
const columnsOf = (view: EditorView) => Math.floor((view.contentDOM.clientWidth - 20) / view.defaultCharacterWidth)

/** A long line folds under itself, a little further in. One whose first word does not fit after its spaces folds inside
 *  that word, or a row of nothing would stand over it. */
const folds = ViewPlugin.fromClass(class {
  decorations: DecorationSet
  columns = 0
  constructor(view: EditorView) { this.decorations = this.read(view) }
  update({ view, docChanged, viewportChanged, geometryChanged }: ViewUpdate) {
    const before = this.columns
    if (geometryChanged) this.columns = columnsOf(view)
    if (docChanged || viewportChanged || this.columns !== before) this.decorations = this.read(view)
  }
  read(view: EditorView) {
    const set = new RangeSetBuilder<Decoration>()
    for (const { from, to } of view.visibleRanges) {
      for (let at = from; at <= to;) {
        const line = view.state.doc.lineAt(at)
        const indent = /^ */.exec(line.text)![0].length, first = /^ *\S*/.exec(line.text)![0].length
        if (indent) set.add(line.from, line.from, Decoration.line({ attributes: { style: `--indent:${indent}`, ...(this.columns && first > this.columns ? { class: 'is-long' } : {}) } }))
        at = line.to + 1
      }
    }
    return set.finish()
  }
}, { decorations: plugin => plugin.decorations })

const PHRASES = EditorState.phrases.of({
  next: 'Next', previous: 'Previous', all: 'All', 'match case': 'Match Case', 'by word': 'Whole Word', replace: 'Replace', 'replace all': 'Replace All', close: 'Close', 'Go to line': 'Go to Line', go: 'Go',
})

/** Tab takes the first name that is offered when none was picked. Enter only takes one that was. */
function takeOffered(view: EditorView): boolean {
  if (completionStatus(view.state) !== 'active') return false
  if (selectedCompletionIndex(view.state) === null) view.dispatch({ effects: setSelectedCompletion(0) })
  return acceptCompletion(view)
}

/** Under the line being written: the bar, and a line more. */
const roomUnder = (view: EditorView) => 44 + (parseFloat(view.dom.closest<HTMLElement>('.sx-work:not([data-place][data-typing])')?.style.getPropertyValue('--bar') ?? '') || 0)

/** When the bar rises over the line being written, the code moves up. One that was scrolled away stays away. */
const staysClear = ViewPlugin.fromClass(class {
  room: number
  constructor(view: EditorView) { this.room = roomUnder(view) }
  update({ view, geometryChanged }: ViewUpdate) {
    const before = this.room
    if (!geometryChanged || (this.room = roomUnder(view)) <= before) return
    view.requestMeasure({
      key: this,
      read() {
        const caret = view.coordsAtPos(view.state.selection.main.head), end = view.scrollDOM.getBoundingClientRect().bottom
        return caret && caret.top < end - before + 44 ? caret.bottom - end + roomUnder(view) : 0
      },
      write(over) { if (over > 0) view.scrollDOM.scrollBy({ top: over, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }) },
    })
  }
})

export default function WorkEditor({ ref, files, open, editing, places: left, readOnly, slip, onSlipGone, onChange, onRun, onCheck, onFocus }: WorkEditorProps) {
  const root = useRef<HTMLDivElement>(null)
  const now = useRef({ onChange, onRun, onCheck, onFocus, onSlipGone })
  now.current = { onChange, onRun, onCheck, onFocus, onSlipGone }

  const [made] = useState(() => {
    const lock = new Compartment()
    const touch = byThumb()
    const states = new Map<string, EditorState>()
    const places = new Map<string, StateEffect<unknown>>()
    const at = { file: open }
    const codeOf = (name: string) => (name === at.file ? view.state : states.get(name)!).doc.toString()
    const locks = (closed: boolean): Extension => closed ? [EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.contentAttributes.of({ tabindex: '0', 'aria-readonly': 'true' })] : []
    const run = (press: 'onRun' | 'onCheck') => () => {
      now.current[press]()
      return true
    }
    const base: Extension = [
      lineNumbers(), highlightActiveLineGutter(), history(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(),
      // A phone's own handles are better for a thumb.
      touch ? [] : [drawSelection(), EditorState.allowMultipleSelections.of(true)],
      EditorView.lineWrapping, EditorState.tabSize.of(4), indentUnit.of('    '), editing?.extension ?? [], syntaxHighlighting(codeTones), folds, staysClear, markField, PHRASES,
      search({ top: true }),
      // On a phone the row of names over the keyboard does this.
      touch || !editing ? [] : autocompletion({
        icons: false, defaultKeymap: false, selectOnOpen: false, maxRenderedOptions: 24,
        override: [context => editing.complete(context, () => Object.fromEntries(files.filter(file => file.name !== at.file).map(file => [file.name.replace(/\.\w+$/, ''), codeOf(file.name)])))],
      }),
      tooltips({ tooltipSpace: view => view.dom.closest('.sx-work')?.getBoundingClientRect() ?? { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight } }),
      // The caret stays clear of the buttons that float over the code.
      EditorView.scrollMargins.of(view => ({ top: 24, bottom: roomUnder(view) })),
      EditorState.changeFilter.of(change => change.newDoc.length <= FILE_LIMIT || change.newDoc.length < change.startState.doc.length),
      keymap.of([
        { key: 'Mod-Enter', run: run('onRun') }, { key: 'Shift-Mod-Enter', run: run('onCheck') },
        { key: 'Ctrl-Space', run: startCompletion }, { key: 'Escape', run: closeCompletion }, { key: 'Tab', run: takeOffered }, { key: 'Enter', run: acceptCompletion },
        { key: 'ArrowDown', run: moveCompletionSelection(true) }, { key: 'ArrowUp', run: moveCompletionSelection(false) },
        ...closeBracketsKeymap, ...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab,
      ]),
      EditorView.updateListener.of(update => {
        if (update.focusChanged) now.current.onFocus(update.view.hasFocus)
        if (update.startState.field(markField) && !update.state.field(markField) && !update.transactions.some(change => change.annotation(byPage))) now.current.onSlipGone()
        if (update.docChanged && !update.transactions.some(change => change.annotation(byPage))) now.current.onChange(at.file, update.state.doc.toString())
      }),
    ]
    for (const { name, code, locked } of files) {
      states.set(name, EditorState.create({
        doc: code,
        selection: { anchor: Math.min(left?.[name] ?? 0, code.length) },
        extensions: [base, lock.of(locks(!!locked || readOnly)), EditorView.contentAttributes.of({
          'aria-label': `${name}${locked ? ', read only' : ''}. Tab indents. Press Escape, then Tab, to leave the editor.`,
          autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-testid': 'work-input',
        })],
      }))
    }
    const view = new EditorView({ state: states.get(open), scrollTo: left?.[open] ? EditorView.scrollIntoView(Math.min(left[open]!, states.get(open)!.doc.length), { y: 'center' }) : undefined })
    /** Does the same to a file whether or not it is the one that is open. */
    const change = (name: string, spec: (state: EditorState) => TransactionSpec) => {
      if (name === at.file) view.dispatch(spec(view.state))
      else states.set(name, states.get(name)!.update(spec(states.get(name)!)).state)
    }
    const show = (name: string) => {
      if (name === at.file || !states.has(name)) return
      states.set(at.file, view.state)
      places.set(at.file, view.scrollSnapshot())
      at.file = name
      view.setState(states.get(name)!)
      const place = places.get(name)
      if (place) view.dispatch({ effects: place })
    }
    const cursors = () => Object.fromEntries(files.map(({ name }) => [name, (name === at.file ? view.state : states.get(name)!).selection.main.head]))
    return { view, lock, locks, change, show, cursors }
  })
  const { view, lock, locks, change, show, cursors } = made

  useEffect(() => {
    root.current!.append(view.dom)
    view.requestMeasure()
    return () => view.dom.remove()
  }, [view])
  useEffect(() => show(open), [open, show])
  const wasReadOnly = useRef(readOnly)
  useEffect(() => {
    if (wasReadOnly.current === readOnly) return
    wasReadOnly.current = readOnly
    for (const { name, locked } of files) change(name, () => ({ effects: lock.reconfigure(locks(!!locked || readOnly)) }))
  }, [change, files, lock, locks, readOnly])
  useEffect(() => {
    if (!slip) return
    const { file, say } = slip
    change(file, state => {
      const line = state.doc.line(Math.min(slip.line, state.doc.lines))
      const within = (at: number) => Math.min(line.from + at, line.to)
      const marked = { from: within(slip.from), to: within(slip.to), line: { from: line.from, to: line.to }, say, indent: /^ */.exec(line.text)![0].length }
      return { effects: [mark.of(marked), EditorView.scrollIntoView(line.from, { y: 'nearest', yMargin: 90 })] }
    })
    return () => change(file, () => ({ effects: mark.of(null), annotations: byPage.of(true) }))
  }, [change, files, slip])

  useImperativeHandle(ref, () => ({
    focus: () => view.focus(),
    blur: () => view.contentDOM.blur(),
    replace(next) {
      for (const [name, code] of Object.entries(next)) change(name, state => (state.doc.toString() === code ? {} : { changes: { from: 0, to: state.doc.length, insert: code }, annotations: byPage.of(true) }))
    },
    places: cursors,
    move(way) { MOVES[way](view) },
    type(piece) {
      const { state } = view
      if (state.readOnly) return
      if (!piece.trim() && !state.selection.main.empty) return void indentMore(view)
      const { from } = state.selection.main
      const word = /^\w/.test(piece)
      const apart = word && /\w/.test(state.sliceDoc(Math.max(0, from - 1), from)) ? ' ' : ''
      const paired = word ? null : insertBracket(state, piece)
      view.dispatch(paired ?? state.update(state.replaceSelection(apart + piece), { userEvent: 'input.type', scrollIntoView: true }))
      view.focus()
    },
    go(name, at) {
      show(name)
      const to = view.state.doc.line(Math.min(Math.max(1, at), view.state.doc.lines))
      view.dispatch({ selection: { anchor: to.to }, effects: EditorView.scrollIntoView(to.from, { y: 'center' }) })
    },
  }), [change, cursors, show, view])

  return <div ref={root} className="sx-work-editor" />
}
