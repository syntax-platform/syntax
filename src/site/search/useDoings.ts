import { useMemo } from 'react'
import { logInfo, logWarn } from '../core/log'
import { downloadSyntaxBackup } from '../core/storage/deviceBackup'
import type { ColorModePreference, ResolvedColorMode } from '../core/theme/colorMode'
import { notify } from '../notice/notify'

/** Something Search can do at once, without going anywhere. */
export interface Doing {
  id: string
  title: string
  /** Other words someone may look for it with. */
  also: string
  run: () => void
}

const THEMES = [
  { mode: 'dark', title: 'Use Dark Mode', also: 'night colour color appearance theme', done: 'Dark mode is on' },
  { mode: 'light', title: 'Use Light Mode', also: 'day bright colour color appearance theme', done: 'Light mode is on' },
  { mode: 'system', title: "Match the Device's Light or Dark", also: 'auto system colour color mode appearance theme', done: 'Light and dark follow your device' },
] as const

export function useDoings({ soundOn, colorMode, resolvedTheme, isSignedIn, updateSound, setColorMode, onSignOut }: {
  soundOn: boolean
  colorMode: ColorModePreference
  resolvedTheme: ResolvedColorMode
  isSignedIn: boolean
  updateSound: (next: boolean) => void
  setColorMode: (next: ColorModePreference) => void
  onSignOut: () => void
}): Doing[] {
  return useMemo(() => {
    const undo = (message: string, back: () => void) => notify(message, { action: { label: 'Undo', onPress: back } })
    return [
      {
        id: 'sound',
        title: soundOn ? 'Turn Sounds Off' : 'Turn Sounds On',
        also: 'sound audio mute quiet volume',
        run: () => {
          updateSound(!soundOn)
          logInfo('settings', 'settings.sound_changed', `Sounds turned ${soundOn ? 'off' : 'on'}.`, { soundOn: !soundOn, source: 'search' })
          undo(soundOn ? 'Sounds are off' : 'Sounds are on', () => updateSound(soundOn))
        },
      },
      ...THEMES.filter(({ mode }) => (mode === 'system' ? colorMode !== 'system' : resolvedTheme !== mode)).map(({ mode, title, also, done }) => ({
        id: `theme-${mode}`,
        title,
        also,
        run: () => {
          setColorMode(mode)
          logInfo('settings', 'settings.color_mode_changed', `Color mode changed to ${mode}.`, { colorMode: mode, source: 'search' })
          undo(done, () => setColorMode(colorMode))
        },
      })),
      {
        id: 'backup',
        title: 'Download a Backup',
        also: 'save data progress file export',
        run: () => {
          if (downloadSyntaxBackup()) return notify('Backup downloaded', { tone: 'success' })
          const message = 'Could not make a backup. Check your browser settings and try again.'
          logWarn('search', 'search.backup_failed', message)
          notify(message, { tone: 'error', source: 'search' })
        },
      },
      ...(isSignedIn ? [{ id: 'sign-out', title: 'Sign Out', also: 'log out logout leave account', run: onSignOut }] : []),
    ]
  }, [soundOn, colorMode, resolvedTheme, isSignedIn, updateSound, setColorMode, onSignOut])
}
