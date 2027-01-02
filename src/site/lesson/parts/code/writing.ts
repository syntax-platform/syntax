// How code is written, the same in both sizes of the editor: a few lines on a page (CodeEditor.tsx), and whole files in a
// workspace (WorkEditor.tsx).
import { closeBrackets, insertBracket } from '@codemirror/autocomplete'
import { history, indentMore } from '@codemirror/commands'
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { EditorState, type Extension } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { codeTones } from './grammars'

/** `step` is how many spaces a step in is. */
export const writing = (step: number): Extension => [
  lineNumbers(), history(), indentOnInput(), bracketMatching(), closeBrackets(), EditorView.lineWrapping,
  EditorState.tabSize.of(step), indentUnit.of(' '.repeat(step)), syntaxHighlighting(codeTones),
]

/** A phone's keyboard mends words, and code is not words. */
export const AS_TYPED = { autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }

/** Types a symbol or a word for a thumb. */
export function typePiece(view: EditorView, piece: string): void {
  const { state } = view
  if (state.readOnly) return
  if (!piece.trim() && !state.selection.main.empty) return void indentMore(view)
  const { from } = state.selection.main
  const word = /^\w/.test(piece)
  const apart = word && /\w/.test(state.sliceDoc(Math.max(0, from - 1), from)) ? ' ' : ''
  const paired = word ? null : insertBracket(state, piece)
  view.dispatch(paired ?? state.update(state.replaceSelection(apart + piece), { userEvent: 'input.type', scrollIntoView: true }))
  view.focus()
}
