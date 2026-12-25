import type { ColorModePreference } from '../core/theme/colorMode'
import type { ShellMenuModel } from './ShellMenu'
import './quickSettings.css'

const SKIES: ReadonlyArray<{ value: ColorModePreference; label: string; says?: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto', says: 'Auto, the same as your device' },
]

/** One picture to press for each thing changed most: the sky of each theme, and the speaker. */
export function QuickSettings({ menu }: { menu: ShellMenuModel }) {
  return (
    <div className="sx-quick" role="group" aria-label="Quick Settings" data-testid="quick-settings">
      {SKIES.map(({ value, label, says }) => (
        <button key={value} type="button" role="menuitemradio" className="sx-quick-key" aria-label={says} aria-checked={menu.colorMode === value} data-testid={`quick-theme-${value}`} onClick={() => menu.onColorMode(value)}>
          <span className="sx-quick-picture" data-sky={value} aria-hidden="true"><i /><i /></span>
          {label}
        </button>
      ))}
      <button type="button" role="menuitemcheckbox" className="sx-quick-key" aria-checked={menu.soundOn} data-testid="quick-sound" onClick={() => menu.onSound(!menu.soundOn)}>
        <span className="sx-quick-picture" data-sound={menu.soundOn ? 'on' : 'off'} aria-hidden="true">
          <svg viewBox="0 0 16 12" shapeRendering="crispEdges" fill="currentColor">
            <path d="M3 4h2v4H3zM5 3h1v6H5zM6 2h1v8H6zM7 1h1v10H7z" />
            <path className="is-on" d="M10 4h1v4h-1zM12 2h1v1h-1zM13 3h1v6h-1zM12 9h1v1h-1z" />
            <path className="is-off" d="M10 4h1v1h-1zM11 5h1v2h-1zM12 4h1v1h-1zM10 7h1v1h-1zM12 7h1v1h-1z" />
          </svg>
        </span>
        Sounds
      </button>
    </div>
  )
}
