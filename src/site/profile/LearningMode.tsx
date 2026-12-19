import { logInfo } from '../core/log'
import { setStudentMode, useStudentState, type StudentMode } from '../student/studentStore'

const MODES: readonly { value: StudentMode; label: string; line: string; recommended?: true }[] = [
  { value: 'school', label: 'With My School', line: 'Your classes, what your teachers post, and what is due.', recommended: true },
  { value: 'solo', label: 'On My Own', line: 'Lessons you choose, at your own pace.' },
]

/** With a school or alone: the one choice that changes which tabs and screens there are. School is the one we recommend. */
export function LearningMode() {
  const { mode } = useStudentState()
  return (
    <div className="sx-lm" role="radiogroup" aria-label="How You Learn" data-testid="learning-mode" data-mode={mode}>
      {MODES.map(choice => (
        <label key={choice.value} className="sx-lm-choice">
          <input
            type="radio"
            name="learning-mode"
            checked={mode === choice.value}
            data-testid={`learning-mode-${choice.value}`}
            onChange={() => {
              setStudentMode(choice.value)
              logInfo('profile', 'profile.mode_changed', `Changed to ${choice.label}.`, { mode: choice.value })
            }}
          />
          <span className="sx-lm-words">
            <span className="sx-lm-name">
              {choice.label}
              {choice.recommended && <span className="sx-lm-tag">Recommended</span>}
            </span>
            <span className="sx-lm-line">{choice.line}</span>
          </span>
        </label>
      ))}
    </div>
  )
}
