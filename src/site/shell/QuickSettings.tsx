import { useId, type ReactNode } from 'react'
import { Settings } from 'lucide-react'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { IconButton, Switch } from '../ui/action'
import { Sheet } from '../ui/sheet'
import './quickSettings.css'

const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' },
] as const
const SIDES = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
] as const

/** One choice out of a few, each a raised key with a small picture of what it does. The arrow keys move between them. */
function Pictures<T extends string>({ title, name, choices, value, onChoose, draw }: {
  title: string
  name: string
  choices: ReadonlyArray<{ id: T; label: string }>
  value: T
  onChoose: (next: T) => void
  draw: (id: T) => ReactNode
}) {
  const group = useId()
  return (
    <fieldset className="sx-qs-part">
      <legend className="sx-qs-title">{title}</legend>
      <div className="sx-qs-choices">
        {choices.map(choice => (
          <label key={choice.id} className="sx-qs-key">
            <input
              type="radio"
              name={`${group}-${name}`}
              checked={value === choice.id}
              onChange={() => onChoose(choice.id)}
              data-testid={`quick-${name}-${choice.id}`}
            />
            <span className="sx-qs-key-face">
              {draw(choice.id)}
              <span className="sx-qs-key-name">{choice.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Quick settings: how Syntax looks and sounds, one press away from any screen. As in osu!, they slide out from the left
 * and the screen behind moves over for them (shell.css), and each part follows the panel in.
 */
export function QuickSettings({ menu, open, onOpen, onNavigate }: {
  menu: Pick<SiteMenuModel, 'colorMode' | 'onColorMode' | 'soundOn' | 'onSound' | 'playerSide' | 'onPlayerSide'>
  open: boolean
  onOpen: (open: boolean) => void
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <IconButton
        className="sx-qs-trigger"
        aria-label="Quick Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-open={open || undefined}
        data-testid="quick-settings-trigger"
        onClick={() => onOpen(!open)}
      >
        <span className="sx-qs-sliders" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </IconButton>
      <Sheet open={open} onClose={() => onOpen(false)} title="Quick Settings" width="side" testId="quick-settings">
        <div className="sx-qs">
          <Pictures
            title="Theme"
            name="theme"
            choices={THEMES}
            value={menu.colorMode}
            onChoose={menu.onColorMode}
            draw={id => <span className="sx-qs-sky" data-sky={id} aria-hidden="true"><i /></span>}
          />
          {menu.playerSide && menu.onPlayerSide && (
            <Pictures
              title="Library Player"
              name="side"
              choices={SIDES}
              value={menu.playerSide}
              onChoose={menu.onPlayerSide}
              draw={id => <span className="sx-qs-screen" data-side={id} aria-hidden="true"><i /><i /><i /><b /></span>}
            />
          )}
          <div className="sx-qs-part sx-qs-row">
            <span className="sx-qs-title">Sounds</span>
            <Switch checked={menu.soundOn} onCheckedChange={menu.onSound} ariaLabel="Sounds" data-testid="quick-sound" />
          </div>
          <button
            type="button"
            className="sx-qs-part sx-qs-all"
            data-testid="quick-all-settings"
            onClick={() => {
              onOpen(false)
              onNavigate('/settings')
            }}
          >
            <Settings size={19} strokeWidth={1.9} aria-hidden="true" />
            All Settings
          </button>
        </div>
      </Sheet>
    </>
  )
}
