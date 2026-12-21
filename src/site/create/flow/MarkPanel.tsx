import { useEffect, useState } from 'react'
import type { Mark, MarkKind } from '../contract'
import { MARK_KINDS, MARK_LABEL } from './edits'
import { FlowPanel } from './FlowPanel'

/** What is wrong with this page, in one press, with a short note if you want. */
export function MarkPanel({
  mark,
  onPick,
  onClear,
  onClose,
}: {
  mark: Mark | undefined
  onPick: (kind: MarkKind, note?: string) => void
  onClear: () => void
  onClose: () => void
}) {
  const [note, setNote] = useState(mark?.note ?? '')
  useEffect(() => setNote(mark?.note ?? ''), [mark?.kind, mark?.note])
  return (
    <FlowPanel role="dialog" label="Mark This Page" onClose={onClose} testId="flow-mark-panel">
      {MARK_KINDS.map(kind => (
        <button
          key={kind}
          type="button"
          data-testid={`flow-mark-kind-${kind}`}
          aria-pressed={mark?.kind === kind}
          onClick={() => onPick(kind, note)}
        >
          {MARK_LABEL[kind]}
        </button>
      ))}
      <label className="sx-flow-note">
        A short note, if you want
        <input
          data-testid="flow-note"
          value={note}
          maxLength={240}
          onChange={event => setNote(event.target.value)}
          onBlur={() => {
            if (mark && (note.trim() || '') !== (mark.note ?? '')) onPick(mark.kind, note)
          }}
        />
      </label>
      {mark ? (
        <button type="button" onClick={onClear}>
          Clear This Mark
        </button>
      ) : null}
    </FlowPanel>
  )
}
