import { Switch } from '../../ui/action'
import { Row, RowList } from '../../ui/page'
import { useLab } from '../../core/labs'
import type { QuestionSide, SitePrefs, Working } from '../settingsModel'
import { Card as Section } from './Card'
import { ChoiceMenu } from './RowControls'

const SIDES: readonly { value: QuestionSide; label: string }[] = [
  { value: 'left', label: 'On the Left' },
  { value: 'top', label: 'On Top' },
  { value: 'right', label: 'On the Right' },
]

const WORKINGS: readonly { value: Working; label: string }[] = [
  { value: 'paper', label: 'On Paper' },
  { value: 'typed', label: 'Digitally' },
]

/** How lessons are laid out and worked in. The three dots of a lesson change the same things. */
export function LessonsSection({ prefs, onChange }: { prefs: SitePrefs; onChange: (patch: Partial<SitePrefs>, what: string) => void }) {
  const drawing = useLab('fullLessons')
  return (
    <Section title="Lessons" testId="settings-lessons">
      <RowList>
        <Row
          title="Question"
          meta="Where it stands to its picture"
          end={<ChoiceMenu label="Question" choices={SIDES} value={prefs.questionSide} onChoose={next => onChange({ questionSide: next }, 'where the question stands')} testId="settings-question-side" />}
        />
        <Row
          title="Show Hints"
          meta="Adds a Hint button to the top of a lesson"
          end={<Switch ariaLabel="Show Hints" checked={prefs.showHints} data-testid="settings-show-hints" onCheckedChange={next => onChange({ showHints: next }, 'Show Hints')} />}
        />
        <Row
          title="Solve Questions"
          meta="What a question you work out in full opens on. A phone always opens it digitally"
          end={<ChoiceMenu label="Solve Questions" choices={WORKINGS} value={prefs.working} onChoose={next => onChange({ working: next }, 'how you solve questions')} testId="settings-working" />}
        />
        {drawing ? (
          <>
          <Row
            title="Draw Mode"
            meta="Adds a Draw button to questions you can work out on paper. Needs a computer"
            end={<Switch ariaLabel="Draw Mode" checked={prefs.drawMode} data-testid="settings-draw-mode" onCheckedChange={next => onChange({ drawMode: next }, 'Draw Mode')} />}
          />
          <Row
            title="Show Plan"
            meta="Shows the steps beside questions you work out yourself"
            end={<Switch ariaLabel="Show Plan" checked={prefs.showPlan} data-testid="settings-show-plan" onCheckedChange={next => onChange({ showPlan: next }, 'Show Plan')} />}
          />
          </>
        ) : null}
      </RowList>
    </Section>
  )
}
