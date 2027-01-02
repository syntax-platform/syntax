// Notes, fixed code and the failing line, as CodeMirror knows them. A note stays on its code while the learner
// types around it, and steps aside when the words it is about are gone.
import { Annotation, EditorState, RangeSetBuilder, StateEffect, StateField, type Extension, type Range, type Transaction } from '@codemirror/state'
import { Decoration, EditorView, GutterMarker, gutterLineClass, WidgetType, type DecorationSet } from '@codemirror/view'
import { placeNotes, type CodeNote } from '@syntax-platform/course/parts/core/code'

/** Set on a change the page makes itself, such as Reset, which may touch what the learner cannot. */
export const byPage = Annotation.define<boolean>()
export const openNote = StateEffect.define<number | null>()
/** The line a run stopped on, counted from 1, and whether the reason opens under it. */
export interface StoppedLine { line: number; say: boolean }
export const markStopped = StateEffect.define<StoppedLine | null>()

interface Standing { index: number; note: CodeNote; from: number; to: number; words: string; shown: boolean }

export interface EditorHosts {
  /** Where the open note, or the reason a run stopped, is drawn, as it comes and as it goes. */
  note(at: HTMLElement, here: boolean): void
  stopped(at: HTMLElement, here: boolean): void
  onPin(index: number): void
}

class Pin extends WidgetType {
  constructor(readonly indexes: readonly number[], readonly open: number | null, readonly line: number, readonly press: (index: number) => void) { super() }
  eq(other: Pin) { return other.line === this.line && other.open === this.open && other.indexes.join() === this.indexes.join() }
  toDOM() {
    const row = document.createElement('span')
    row.className = 'sx-code-pins'
    for (const index of this.indexes) {
      const pin = document.createElement('button')
      pin.type = 'button'
      pin.className = 'sx-code-pin'
      pin.dataset.testid = `code-pin-${index + 1}`
      pin.setAttribute('aria-expanded', String(index === this.open))
      pin.setAttribute('aria-label', `Note ${index + 1}, line ${this.line}`)
      const face = document.createElement('span')
      face.textContent = String(index + 1)
      pin.append(face)
      // A press on a note must not open a phone's keyboard or move the cursor.
      pin.addEventListener('mousedown', event => event.preventDefault())
      pin.addEventListener('click', () => this.press(index))
      row.append(pin)
    }
    return row
  }
  ignoreEvent() { return true }
}

class Host extends WidgetType {
  constructor(readonly name: string, readonly give: (at: HTMLElement, here: boolean) => void) { super() }
  eq(other: Host) { return other.name === this.name }
  toDOM() {
    const el = document.createElement('div')
    el.className = 'sx-code-host'
    el.contentEditable = 'false'
    this.give(el, true)
    return el
  }
  destroy(el: HTMLElement) { this.give(el, false) }
  ignoreEvent() { return true }
  get estimatedHeight() { return 110 }
}

/** Where nothing is written yet, and nothing else says where to begin. */
class Here extends WidgetType {
  eq() { return true }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'sx-code-here'
    el.setAttribute('aria-hidden', 'true')
    el.textContent = 'Write here'
    return el
  }
  ignoreEvent() { return false }
}

class LineLook extends GutterMarker {
  constructor(readonly elementClass: string) { super() }
}
const MINE = new LineLook('sx-code-mine')
const LIT = new LineLook('is-lit')
const STOPPED = new LineLook('is-stopped')

/** The learner's part: everything outside it is fixed. */
export function minePart(from: number, to: number): StateField<{ from: number; to: number }> {
  return StateField.define({
    create: () => ({ from, to }),
    update: (at, tr) => (tr.docChanged ? { from: tr.changes.mapPos(at.from, -1), to: tr.changes.mapPos(at.to, 1) } : at),
  })
}

export function onlyMine(mine: ReturnType<typeof minePart>): Extension {
  return EditorState.changeFilter.of(tr => {
    if (tr.annotation(byPage)) return true
    const { from, to } = tr.startState.field(mine)
    let outside = false
    tr.changes.iterChanges((a, b) => { if (b < from || a > to) outside = true })
    if (outside) return false
    return [0, from, to, tr.startState.doc.length]
  })
}

const wordsAt = (state: EditorState, from: number, to: number) => state.sliceDoc(from, to)

function place(state: EditorState, notes: readonly CodeNote[], before: readonly Standing[] = [], tr?: Transaction): Standing[] {
  const fresh = new Map(placeNotes(state.doc.toString(), notes).map(note => [note.index, note]))
  return notes.flatMap((note, index): Standing[] => {
    const was = before.find(standing => standing.index === index)
    if (was && tr) {
      const from = tr.changes.mapPos(was.from, 1)
      const to = Math.max(from, tr.changes.mapPos(was.to, -1))
      const words = wordsAt(state, from, to)
      if (words.trim() && (typeof note.on === 'number' || words === was.words || words === note.try?.put)) return [{ ...was, from, to, shown: true }]
    }
    const at = fresh.get(index)
    if (at) return [{ index, note, from: at.from, to: at.to, words: was?.words ?? wordsAt(state, at.from, at.to), shown: true }]
    return was ? [{ ...was, from: 0, to: 0, shown: false }] : []
  })
}

export interface NotesState { open: number | null; stopped: StoppedLine | null; standing: Standing[]; lines: DecorationSet }

export function notesField(notes: readonly CodeNote[], mine: ReturnType<typeof minePart>, hosts: EditorHosts) {
  const draw = (state: EditorState, open: number | null, stopped: StoppedLine | null, standing: Standing[]): DecorationSet => {
    const out: Range<Decoration>[] = []
    const { doc } = state
    const part = state.field(mine)
    const shown = standing.filter(note => note.shown)
    const active = shown.find(note => note.index === open)
    const lit = active ? [doc.lineAt(active.from).number, doc.lineAt(active.to).number] as const : null
    const pins = new Map<number, number[]>()
    for (const note of shown) {
      const line = doc.lineAt(note.to).number
      pins.set(line, [...(pins.get(line) ?? []), note.index])
    }
    const mineFrom = doc.lineAt(part.from).number
    const mineTo = doc.lineAt(part.to).number
    for (let n = 1; n <= doc.lines; n += 1) {
      const line = doc.line(n)
      const indent = /^\s*/.exec(line.text)![0].length
      const looks = [
        n >= mineFrom && n <= mineTo ? 'sx-code-mine' : 'sx-code-fixed',
        n === mineFrom ? 'is-first' : '', n === mineTo ? 'is-last' : '',
        lit && n >= lit[0] && n <= lit[1] ? 'is-lit' : '', n === stopped?.line ? 'is-stopped' : '',
      ].filter(Boolean).join(' ')
      out.push(Decoration.line({ class: looks, attributes: { style: `--indent: ${indent}; --pins: ${pins.get(n)?.length ?? 0}` } }).range(line.from))
      const here = pins.get(n)
      if (here) out.push(Decoration.widget({ widget: new Pin(here, open, n, hosts.onPin), side: 1 }).range(line.to))
    }
    if (!state.sliceDoc(part.from, part.to).trim()) out.push(Decoration.widget({ widget: new Here(), side: 1 }).range(doc.line(mineFrom).to))
    const kept: Standing[] = []
    for (const note of [...shown].sort((a, b) => Number(b.index === open) - Number(a.index === open) || a.index - b.index)) {
      if (note.to <= note.from || kept.some(other => note.to > other.from && note.from < other.to)) continue
      kept.push(note)
      out.push(Decoration.mark({ class: 'sx-code-mark', attributes: { 'data-note': String(note.index), ...(note.index === open ? { 'data-open': '' } : {}) } }).range(note.from, note.to))
    }
    if (active) out.push(Decoration.widget({ widget: new Host(`note-${active.index}`, hosts.note), block: true, side: 2 }).range(doc.lineAt(active.to).to))
    if (stopped?.say && stopped.line <= doc.lines) out.push(Decoration.widget({ widget: new Host('stopped', hosts.stopped), block: true, side: 1 }).range(doc.line(stopped.line).to))
    return Decoration.set(out, true)
  }

  const field: StateField<NotesState> = StateField.define<NotesState>({
    create(state) {
      const standing = place(state, notes)
      return { open: null, stopped: null, standing, lines: draw(state, null, null, standing) }
    },
    update(now, tr) {
      let { open, stopped, standing } = now
      if (tr.docChanged) {
        standing = place(tr.state, notes, standing, tr)
        stopped = null
      }
      for (const effect of tr.effects) {
        if (effect.is(openNote)) open = effect.value
        if (effect.is(markStopped)) stopped = effect.value
      }
      if (open !== null && !standing.some(note => note.index === open && note.shown)) open = null
      if (!tr.docChanged && open === now.open && stopped === now.stopped) return now
      return { open, stopped, standing, lines: draw(tr.state, open, stopped, standing) }
    },
    provide: self => [
      EditorView.decorations.from(self, value => value.lines),
      gutterLineClass.compute([self, mine], state => {
        const { open, stopped, standing } = state.field(self)
        const part = state.field(mine)
        const active = standing.find(note => note.index === open)
        const set = new RangeSetBuilder<GutterMarker>()
        for (let n = 1; n <= state.doc.lines; n += 1) {
          const line = state.doc.line(n)
          if (n === stopped?.line) set.add(line.from, line.from, STOPPED)
          if (active && line.to >= active.from && line.from <= active.to) set.add(line.from, line.from, LIT)
          if (line.to >= part.from && line.from <= part.to) set.add(line.from, line.from, MINE)
        }
        return set.finish()
      }),
    ],
  })
  return field
}
