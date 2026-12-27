import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { logInfo, logWarn } from '../../core/log'
import { ThemeChoice } from '../../core/theme/ThemeChoice'
import { Button, Switch } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'
import { LessonsSection } from './LessonsSection'
import { isAtDefaultSettings } from '../settingsModel'
import { SemaSettingsSection } from '../../semaSwitch'
import type { SettingsPageProps } from './SettingsPage'

const openMark = <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />

/** How you learn, how Syntax looks and sounds, Sema, and what is left over. Every change saves at once. */
export function GeneralSection({
  colorMode,
  onChangeColorMode,
  soundOn,
  onChangeSound,
  prefs,
  onPatchPrefs,
  onResetAllSettings,
  onNotice,
  onNavigate,
}: SettingsPageProps) {
  const [askReset, setAskReset] = useState(false)
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs })

  /** The control shows that a change was saved, so only a failure needs words. */
  const saved = (ok: boolean | void, what: string): boolean => {
    if (ok === false) {
      const message = 'Could not save that change. Check your browser settings and try again.'
      logWarn('settings', 'settings.save_failed', message, { what })
      onNotice?.(message)
      return false
    }
    logInfo('settings', 'settings.changed', `Changed ${what}.`, { what })
    return true
  }

  return (
    <>
      <Section title="Look and Sound">
        <RowList>
          <Row
            title="Theme"
            end={
              <ThemeChoice
                value={colorMode}
                onChange={next => saved(onChangeColorMode(next), 'colour mode')}
                size="small"
                testId="settings-color-mode"
              />
            }
          />
          <Row
            title="Sounds"
            end={
              <Switch
                ariaLabel="Sounds"
                checked={soundOn}
                data-testid="settings-sound"
                onCheckedChange={next => saved(onChangeSound(next), 'sound')}
              />
            }
          />
        </RowList>
      </Section>

      <LessonsSection prefs={prefs} onChange={(patch, what) => saved(onPatchPrefs(patch), what)} />

      <SemaSettingsSection prefs={prefs} onChange={(patch, what) => saved(onPatchPrefs(patch), what)} />

      <Section title="More">
        <RowList>
          <Row
            title="Your Account"
            meta="Name, picture, sign-in and backup"
            href="/profile/account"
            onPress={() => onNavigate('/profile/account')}
            end={openMark}
            testId="settings-account"
          />
        </RowList>
        <RowList className="sx-set-last">
          <Row
            title="Reset All Settings"
            meta="Your lessons and progress stay"
            testId="settings-reset-row"
            end={
              <Button
                variant="danger-outline"
                size="compact"
                disabled={atDefaults}
                aria-label="Reset All Settings"
                data-testid="settings-reset-all"
                onClick={() => setAskReset(true)}
              >
                Reset
              </Button>
            }
          />
        </RowList>
      </Section>

      <ConfirmDialog
        open={askReset}
        title="Reset All Settings?"
        body="Every setting goes back to how it started. Your lessons and progress stay."
        confirmLabel="Reset"
        confirmTone="danger"
        cancelLabel="Keep My Settings"
        testId="settings-reset-dialog"
        onCancel={() => setAskReset(false)}
        onConfirm={() => {
          setAskReset(false)
          if (saved(onResetAllSettings(), 'every setting back to the start')) onNotice?.('Settings reset')
        }}
      />
    </>
  )
}
