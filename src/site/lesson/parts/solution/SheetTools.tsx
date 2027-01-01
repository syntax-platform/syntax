import { Check, Hand, Trash2, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { TOOL_PICTURES } from '../../../assignments/drawing/DrawingTools'
import type { SetTools, Tool, Tools } from '../../../assignments/tools'

/** What working a question out by hand needs, and no more. The paper of an assignment has the rest. */
export const SHEET_TOOLS = [['pen', 'Pen'], ['line', 'Line'], ['eraser', 'Eraser']] as const satisfies readonly (readonly [Tool, string])[]

export function SheetTools({ tools, setTools, canUndo, onUndo, blank, onClear, onDone }: {
  tools: Tools
  setTools: SetTools
  canUndo: boolean
  onUndo: () => void
  blank: boolean
  onClear: () => void
  /** On a phone, where the paper has the whole screen. */
  onDone?: () => void
}) {
  const key = (word: string, id: string, picture: ReactNode, press: () => void, more: { pressed?: boolean; off?: boolean } = {}) => (
    <button type="button" className="sx-sheet-key" data-testid={`sheet-${id}`} aria-pressed={more.pressed} aria-disabled={more.off || undefined} onClick={() => { if (!more.off) press() }}>{picture}<span>{word}</span></button>
  )
  return (
    // A press here leaves the keyboard on the paper.
    <div className="sx-sheet-tools" role="toolbar" aria-label="Drawing tools" onMouseDown={event => event.preventDefault()}>
      {SHEET_TOOLS.map(([id, word]) => <span key={id}>{key(word, id, TOOL_PICTURES[id], () => setTools({ tool: id }), { pressed: tools.tool === id })}</span>)}
      {tools.penSeen ? key('Finger', 'finger', <Hand size={22} strokeWidth={1.9} aria-hidden="true" />, () => setTools({ fingerDraws: !tools.fingerDraws }), { pressed: tools.fingerDraws }) : null}
      {key('Undo', 'undo', <Undo2 size={22} strokeWidth={2} aria-hidden="true" />, onUndo, { off: !canUndo })}
      {key('Clear', 'clear', <Trash2 size={21} strokeWidth={1.9} aria-hidden="true" />, onClear, { off: blank })}
      {onDone ? <span className="sx-sheet-done">{key('Done', 'done', <Check size={23} strokeWidth={2.6} aria-hidden="true" />, onDone)}</span> : null}
    </div>
  )
}
