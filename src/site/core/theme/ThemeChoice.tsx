import { CapsuleControl, type CapsuleSize } from '../../ui/tabs/CapsuleControl'
import type { ColorModePreference } from './colorMode'
import './themeChoice.css'

const sky = (at: ColorModePreference) => <span className="sx-sky" data-sky={at} aria-hidden="true"><i /></span>

const CHOICES = [
  { value: 'light', label: 'Light', picture: sky('light') },
  { value: 'dark', label: 'Dark', picture: sky('dark') },
  { value: 'system', label: 'Auto', ariaLabel: 'Auto, the same as your device', picture: sky('system') },
] as const

/** Light, Dark or Auto, each with its own sky. The one control for it, in the menu and in Settings. */
export function ThemeChoice({ value, onChange, size, wide = false, testId }: {
  value: ColorModePreference
  onChange: (next: ColorModePreference) => void
  size?: CapsuleSize
  /** As wide as what it stands in, a third to each. */
  wide?: boolean
  testId?: string
}) {
  return <CapsuleControl choices={CHOICES} value={value} onChange={onChange} ariaLabel="Colours" size={size} className={`sx-theme-choice${wide ? ' is-wide' : ''}`} testId={testId} />
}
