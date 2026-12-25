// One shared words editor for any Syntax PageDoc, used by the boards on Create's canvas.
import type { PageDoc, TextPart } from '@syntax-platform/course'
import { Button, TextInput } from '../ui/action'
import { Key } from '../ui/key'

export type PageInputMap = Record<string, unknown>

interface LabelItem {
  id?: string
  name?: string
  label: string
  hint?: string
}

interface GoalMap {
  say?: string
  [key: string]: unknown
}

interface PairItem {
  id?: string
  left: string
  right: string
}

export interface PageWordsEditorProps {
  /** Controlled page document (or pass input directly). */
  page?: PageDoc
  input?: PageInputMap
  onChange: (nextInput: PageInputMap) => void
  /** Optional lesson name field (shown only when provided with onLessonNameChange). */
  lessonName?: string
  onLessonNameChange?: (nextLessonName: string) => void
  /** Compact spacing for inside a board. */
  compact?: boolean
  /** Optional Save / Cancel footer for compact artboard editing. */
  onSave?: () => void
  onCancel?: () => void
  saving?: boolean
}

export function PageWordsEditor({
  page,
  input: inputProp,
  onChange,
  lessonName,
  onLessonNameChange,
  compact = false,
  onSave,
  onCancel,
  saving = false,
}: PageWordsEditorProps) {
  const input = (inputProp ?? (page?.input as PageInputMap | undefined) ?? {}) as PageInputMap
  const patch = (field: string, value: unknown) => onChange({ ...input, [field]: value })
  const choices = Array.isArray(input.choices) ? (input.choices as LabelItem[]) : []
  const parts = Array.isArray(input.parts) ? (input.parts as TextPart[]) : []
  const items = Array.isArray(input.items) ? (input.items as LabelItem[]) : []
  const sliders = Array.isArray(input.sliders) ? (input.sliders as LabelItem[]) : []
  const pairs = Array.isArray(input.pairs) ? (input.pairs as PairItem[]) : []
  const goal =
    input.goal && typeof input.goal === 'object' && !Array.isArray(input.goal)
      ? (input.goal as GoalMap)
      : null

  return (
    <div className={compact ? 'sx-words-editor is-compact' : 'sx-words-editor'} data-testid="page-words-editor">
      {lessonName !== undefined && onLessonNameChange && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Lesson Name</span>
          <TextInput
            type="text"
            value={lessonName}
            onChange={event => onLessonNameChange(event.target.value)}
          />
        </label>
      )}

      {typeof input.title === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Title</span>
          <TextInput
            type="text"
            className={compact ? undefined : 'sx-edit-big-input'}
            value={input.title}
            onChange={event => patch('title', event.target.value)}
          />
        </label>
      )}

      {typeof input.prompt === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Question</span>
          <textarea
            className={compact ? 'sx-edit-input' : 'sx-edit-input is-big'}
            rows={2}
            value={input.prompt}
            onChange={event => patch('prompt', event.target.value)}
          />
        </label>
      )}

      {typeof input.body === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Words</span>
          <textarea
            className="sx-edit-input"
            rows={compact ? 3 : 5}
            value={input.body}
            onChange={event => patch('body', event.target.value)}
          />
        </label>
      )}

      {parts.map((part, idx) => (
        <label key={idx} className="sx-edit-group">
          <span className="sx-edit-label">{`Words, Part ${idx + 1}`}</span>
          <textarea
            className="sx-edit-input"
            rows={compact ? 2 : 3}
            value={part.say}
            onChange={event => patch('parts', parts.map((one, i) => (i === idx ? { ...one, say: event.target.value } : one)))}
          />
        </label>
      ))}

      {choices.length > 0 && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Choices</span>
          <ul className="sx-edit-list">
            {choices.map((choice, idx) => (
              <li key={choice.id ?? idx} className="sx-edit-choice-row">
                <TextInput
                  type="text"
                  value={choice.label}
                  aria-label={`Choice ${idx + 1}`}
                  onChange={event => {
                    const next = choices.map((c, i) => (i === idx ? { ...c, label: event.target.value } : c))
                    patch('choices', next)
                  }}
                />
                {typeof choice.hint === 'string' && (
                  <TextInput
                    type="text"
                    value={choice.hint}
                    aria-label={`Choice ${idx + 1} hint`}
                    placeholder="Hint for this choice"
                    onChange={event => {
                      const next = choices.map((c, i) => (i === idx ? { ...c, hint: event.target.value } : c))
                      patch('choices', next)
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {items.length > 0 && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Order Items</span>
          <ul className="sx-edit-list">
            {items.map((item, idx) => (
              <li key={item.id ?? idx} className="sx-edit-choice-row">
                <TextInput
                  type="text"
                  value={item.label}
                  aria-label={`Item ${idx + 1}`}
                  onChange={event => {
                    const next = items.map((it, i) => (i === idx ? { ...it, label: event.target.value } : it))
                    patch('items', next)
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {sliders.length > 0 && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Sliders</span>
          <ul className="sx-edit-list">
            {sliders.map((slider, idx) => (
              <li key={slider.name ?? idx} className="sx-edit-choice-row">
                <TextInput
                  type="text"
                  value={slider.label}
                  aria-label={`Slider ${idx + 1}`}
                  onChange={event => {
                    const next = sliders.map((s, i) => (i === idx ? { ...s, label: event.target.value } : s))
                    patch('sliders', next)
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {pairs.length > 0 && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Pairs</span>
          <ul className="sx-edit-list">
            {pairs.map((pair, idx) => (
              <li key={pair.id ?? idx} className="sx-edit-pair">
                <TextInput
                  type="text"
                  value={pair.left}
                  aria-label={`Pair ${idx + 1} left`}
                  onChange={event => {
                    const next = pairs.map((p, i) => (i === idx ? { ...p, left: event.target.value } : p))
                    patch('pairs', next)
                  }}
                />
                <span className="sx-edit-join" aria-hidden="true" />
                <TextInput
                  type="text"
                  value={pair.right}
                  aria-label={`Pair ${idx + 1} right`}
                  onChange={event => {
                    const next = pairs.map((p, i) => (i === idx ? { ...p, right: event.target.value } : p))
                    patch('pairs', next)
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {goal && typeof goal.say === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Goal</span>
          <textarea
            className="sx-edit-input"
            rows={2}
            value={goal.say}
            onChange={event => patch('goal', { ...goal, say: event.target.value })}
          />
        </label>
      )}

      {typeof input.hint === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Hint</span>
          <textarea
            className="sx-edit-input"
            rows={2}
            value={input.hint}
            onChange={event => patch('hint', event.target.value)}
          />
        </label>
      )}

      {typeof input.why === 'string' && (
        <label className="sx-edit-group">
          <span className="sx-edit-label">Why the Answer Works</span>
          <textarea
            className="sx-edit-input"
            rows={compact ? 2 : 3}
            value={input.why}
            onChange={event => patch('why', event.target.value)}
          />
        </label>
      )}

      {(onSave || onCancel) && (
        <div className="sx-words-editor-actions">
          {onCancel && (
            <Button size="compact" variant="quiet" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          {onSave && (
            <Key size="small" width="words" onClick={onSave} disabled={saving} data-testid="page-words-save">
              {saving ? 'Saving...' : 'Save Page'}
            </Key>
          )}
        </div>
      )}
    </div>
  )
}
