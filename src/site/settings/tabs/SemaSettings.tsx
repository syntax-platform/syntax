import { SEMA_EXPRESSIONS, SEMA_SHAPES, SEMA_TAILS } from '../../sema/bloub'
import { Switch } from '../../ui/action'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'
import { SettingsSema } from '../SettingsSema'
import type { SitePrefs } from '../settingsModel'
import { ChoiceMenu } from './RowControls'

const named = <T extends string>(items: readonly { id: T; label: string }[]) =>
  items.map(item => ({ value: item.id, label: item.label }))

const SHAPES = named(SEMA_SHAPES)
const TAILS = named(SEMA_TAILS)
const EXPRESSIONS = named(SEMA_EXPRESSIONS)

/** Sema on or off, and how Sema looks, with Sema standing there to show it. */
export function SemaSettings({
  prefs,
  onChange,
}: {
  prefs: SitePrefs
  onChange: (patch: Partial<SitePrefs>, what: string) => void
}) {
  return (
    <Section title="Sema" className="sx-set-card-sema" testId="settings-sema-section">
      <div className="sx-set-sema" data-showing={prefs.showSema || undefined}>
        {prefs.showSema && (
          <div className="sx-set-sema-stage" data-testid="settings-sema-preview">
            <SettingsSema shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression} />
          </div>
        )}
        <RowList>
          <Row
            title="Show Sema"
            end={
              <Switch
                ariaLabel="Show Sema"
                checked={prefs.showSema}
                data-testid="settings-show-sema"
                onCheckedChange={next => onChange({ showSema: next }, 'show Sema')}
              />
            }
          />
          {prefs.showSema && (
            <>
              <Row
                title="Shape"
                end={
                  <ChoiceMenu
                    label="Shape"
                    testId="settings-sema-shape"
                    choices={SHAPES}
                    value={prefs.semaShape}
                    onChoose={next => onChange({ semaShape: next }, 'Sema shape')}
                  />
                }
              />
              <Row
                title="Tail"
                end={
                  <ChoiceMenu
                    label="Tail"
                    testId="settings-sema-tail"
                    choices={TAILS}
                    value={prefs.semaTail}
                    onChoose={next => onChange({ semaTail: next }, 'Sema tail')}
                  />
                }
              />
              <Row
                title="Expression"
                end={
                  <ChoiceMenu
                    label="Expression"
                    testId="settings-sema-expression"
                    choices={EXPRESSIONS}
                    value={prefs.semaExpression}
                    onChoose={next => onChange({ semaExpression: next }, 'Sema expression')}
                  />
                }
              />
            </>
          )}
        </RowList>
      </div>
    </Section>
  )
}
