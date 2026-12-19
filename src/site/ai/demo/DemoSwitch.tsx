import { useSyncExternalStore } from 'react'
import { Section, SideNav } from '../../ui/page'
import { chooseDemo, DEMO_CHOICES, readDemoChoice, subscribeDemoChoice, type DemoChoice } from './demoChoice'

/** Dev builds only: shows each AI state with made-up work. Off shows what is really there. */
export function DemoSwitch() {
  const choice = useSyncExternalStore(subscribeDemoChoice, readDemoChoice, () => null)
  return (
    <Section title="Made-Up Work (Dev Only)" size="small" testId="ai-demo-switch">
      <SideNav
        label="Made-up AI state"
        items={[{ key: 'off', label: 'Off' }, ...DEMO_CHOICES.map(item => ({ key: item.id, label: item.label }))]}
        active={choice ?? 'off'}
        onPick={key => chooseDemo(key === 'off' ? null : (key as DemoChoice))}
      />
    </Section>
  )
}
