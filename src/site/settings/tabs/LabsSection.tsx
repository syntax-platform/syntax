import { memo, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { getChannel } from '../../core/channel'
import {
  LAB_LIST,
  acceptLabsWarning,
  defaultLabEnabled,
  hasAcceptedLabsWarning,
  hasCustomLabs,
  resetAllLabs,
  setLabEnabled,
  useAllLabs,
  type LabDefinition,
  type LabId,
} from '../../core/labs'
import { Button, Switch } from '../../ui/action'
import { Key } from '../../ui/key'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'

export interface LabsSectionProps {
  onNotice?: (message: string) => void
}

function badgeFor(lab: LabDefinition, isBeta: boolean): string {
  if (lab.rollout === 'default') return 'Default'
  if (lab.rollout === 'beta') return isBeta ? 'On in Beta' : 'In Beta'
  return 'Experimental'
}

/**
 * Early and rolling-out features (modeled on T3 Code's Settings -> Labs).
 * What they are is said once on each device before they show, so nobody switches one on by accident.
 */
export const LabsSection = memo(function LabsSection({ onNotice }: LabsSectionProps) {
  const [accepted, setAccepted] = useState(() => hasAcceptedLabsWarning())
  const state = useAllLabs()
  const anyChanged = hasCustomLabs(state)
  const channel = getChannel()
  const isBeta = channel === 'beta' || channel === 'alpha'
  const hasBetaDefaults = isBeta && LAB_LIST.some(lab => defaultLabEnabled(lab.id, 'beta'))

  function handleAccept() {
    if (!acceptLabsWarning()) {
      onNotice?.('Could not save that choice. Check your browser settings and try again.')
      return
    }
    setAccepted(true)
  }

  function handleToggle(id: LabId, next: boolean) {
    if (!setLabEnabled(id, next)) {
      onNotice?.('Could not save that change. Check your browser settings and try again.')
    }
  }

  function handleReset() {
    if (!resetAllLabs()) {
      onNotice?.('Could not reset Labs settings. Check your browser settings and try again.')
      return
    }
    onNotice?.('Labs features reset to defaults')
  }

  const content = (
    <Section title="Experimental Features" className="sx-set-card-labs" testId="settings-labs-section">
      <p className="sx-labs-intro">
        {hasBetaDefaults
          ? 'Upcoming features start turned on here in Beta while Stable keeps the previous design. Switch anything off or back on anytime.'
          : 'Early features we are still refining. Everything here is off by default on Stable and can be switched off anytime.'}
      </p>
      <RowList>
        {LAB_LIST.map(lab => (
          <Row
            key={lab.id}
            testId={`settings-lab-row-${lab.id}`}
            title={
              <span className="sx-lab-title">
                <span>{lab.title}</span>
                <span className="sx-lab-badge">{badgeFor(lab, isBeta)}</span>
              </span>
            }
            meta={lab.description}
            end={
              <Switch
                ariaLabel={lab.title}
                checked={state[lab.id]}
                data-testid={`settings-lab-${lab.id}`}
                onCheckedChange={next => handleToggle(lab.id, next)}
              />
            }
          />
        ))}
      </RowList>
      {anyChanged && (
        <RowList className="sx-set-last">
          <Row
            title="Reset Labs"
            meta={hasBetaDefaults ? 'Restore Beta defaults for every feature here' : 'Turn all experimental features back off'}
            testId="settings-labs-reset-row"
            end={
              <Button
                variant="outline"
                size="compact"
                data-testid="settings-labs-reset"
                onClick={handleReset}
              >
                Reset
              </Button>
            }
          />
        </RowList>
      )}
    </Section>
  )

  if (accepted) return content

  return (
    <div className="sx-labs-gated">
      <div inert aria-hidden="true">{content}</div>
      <div className="sx-labs-glass" aria-hidden="true" />
      <section className="sx-labs-gate-card" aria-labelledby="sx-labs-gate-title" data-testid="settings-labs-warning">
        <span className="sx-labs-gate-icon" aria-hidden="true"><FlaskConical size={22} strokeWidth={2.1} /></span>
        <h2 id="sx-labs-gate-title" className="sx-labs-gate-title">Syntax Labs</h2>
        <p className="sx-labs-gate-copy">
          {hasBetaDefaults
            ? 'Upcoming features start turned on here so you can try them first. You can switch any of them off anytime, and your saved progress stays safe.'
            : 'Features in Labs are early experiments. They may change, look unfinished, or be removed later. Your lessons and saved progress stay safe either way.'}
        </p>
        <Key tone="ink" size="small" width="words" data-testid="settings-labs-accept" onClick={handleAccept}>Show Labs Features</Key>
      </section>
    </div>
  )
})
