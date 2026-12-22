// Handles search-bar quick actions (sound, theme, backup, navigation, sign-out) with undo notices.
import { useCallback } from 'react'
import { logInfo, logWarn } from '../core/log'
import type { ColorModePreference } from '../core/theme/colorMode'
import { notify } from '../notice/notify'
import { downloadSyntaxBackup } from '../core/storage/deviceBackup'
import type { SearchSettingAction } from './searchModel'

export function useSearchSettingAction({
  soundOn,
  colorMode,
  updateSound,
  setColorMode,
  pushNotice,
  navigate,
  handleSignOut,
}: {
  soundOn: boolean
  colorMode: ColorModePreference
  updateSound: (next: boolean) => void
  setColorMode: (next: ColorModePreference) => void
  pushNotice: (message: string, onUndo?: () => void, actionLabel?: string) => void
  navigate: (path: string) => void
  handleSignOut: () => void
}) {
  return useCallback(
    (action: SearchSettingAction) => {
      if (action === 'toggle-sound') {
        const prev = soundOn
        const next = !prev
        updateSound(next)
        logInfo('settings', 'settings.sound_changed', `Sounds turned ${next ? 'on' : 'off'}.`, {
          soundOn: next,
          source: 'search',
        })
        pushNotice(next ? 'Sounds are on' : 'Sounds are off', () => updateSound(prev))
        return
      }
      if (action === 'set-dark' || action === 'set-light' || action === 'set-system') {
        const prev = colorMode
        const next: ColorModePreference = action === 'set-dark' ? 'dark' : action === 'set-light' ? 'light' : 'system'
        setColorMode(next)
        logInfo('settings', 'settings.color_mode_changed', `Color mode changed to ${next}.`, {
          colorMode: next,
          source: 'search',
        })
        const label =
          next === 'dark'
            ? 'Dark mode is on'
            : next === 'light'
              ? 'Light mode is on'
              : "Matching the device's color mode"
        pushNotice(label, () => setColorMode(prev))
        return
      }
      if (action === 'open-settings') {
        navigate('/settings')
        return
      }
      if (action === 'open-extensions') {
        navigate('/settings/courses')
        return
      }
      if (action === 'open-add') {
        navigate('/add')
        return
      }
      if (action === 'sign-out') {
        handleSignOut()
        return
      }
      if (action === 'download-backup') {
        if (downloadSyntaxBackup()) {
          notify('Backup downloaded', { tone: 'success' })
        } else {
          const message = 'Could not make a backup. Check your browser settings and try again.'
          logWarn('search', 'search.backup_failed', message)
          notify(message, { tone: 'error', source: 'search' })
        }
      }
    },
    [soundOn, colorMode, updateSound, setColorMode, pushNotice, navigate, handleSignOut],
  )
}
