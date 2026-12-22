import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { useLab } from '../../core/labs'
import { logInfo, logWarn } from '../../core/log'
import type { ColorModePreference } from '../../core/theme/colorMode'
import { COURSE_LAYOUT_CHOICE_OPEN, COURSE_LAYOUTS } from '../../course/courseLayout'
import { Slot } from '../../slots/Part'
import { Button, Switch } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'
import { isAtDefaultSettings, type LogoClickTarget, type PlayerSide } from '../settingsModel'
import { ChoiceMenu } from './RowControls'
import { SemaSettingsSection } from '../../semaSwitch'
import type { SettingsPageProps } from './SettingsPage'
import { playIntroNow, readIntroOnOpen, writeIntroOnOpen } from '../../welcome/welcomeIntro'

const COLOR_MODES: readonly { value: ColorModePreference; label: string; ariaLabel?: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto', ariaLabel: 'Auto, the same as your device' },
]

const LOGO_TARGETS: readonly { value: LogoClickTarget; label: string }[] = [
  { value: 'home', label: 'Home' },
  { value: 'library', label: 'Library' },
]

const PLAYER_SIDES: readonly { value: PlayerSide; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
]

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
  const newLibrary = useLab('newLibrary')
  const introLab = useLab('welcomeIntro')
  const [introOnOpen, setIntroOnOpen] = useState(readIntroOnOpen)
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs }) && introOnOpen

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
            title="Colours"
            end={
              <CapsuleControl
                choices={COLOR_MODES}
                value={colorMode}
                onChange={next => saved(onChangeColorMode(next), 'colour mode')}
                ariaLabel="Colours"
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
          {newLibrary && (
            <Row
              title="Player Side"
              meta="Where the course player stands in your Library"
              end={
                <CapsuleControl
                  choices={PLAYER_SIDES}
                  value={prefs.playerSide}
                  onChange={next => saved(onPatchPrefs({ playerSide: next }), 'player side')}
                  ariaLabel="Player Side"
                  size="small"
                  testId="settings-player-side"
                />
              }
            />
          )}
          {introLab && (
            <>
              <Row
                title="Play Intro When Syntax Opens"
                end={
                  <Switch
                    ariaLabel="Play Intro When Syntax Opens"
                    checked={introOnOpen}
                    data-testid="settings-intro-on-open"
                    onCheckedChange={next => {
                      if (saved(writeIntroOnOpen(next), 'whether the intro plays when Syntax opens')) setIntroOnOpen(next)
                    }}
                  />
                }
              />
              <Row
                title="Intro"
                meta="Watch it now"
                end={
                  <Button
                    variant="outline"
                    size="compact"
                    data-testid="settings-intro-play"
                    onClick={() => playIntroNow(true)}
                  >
                    Play
                  </Button>
                }
              />
            </>
          )}
          {COURSE_LAYOUT_CHOICE_OPEN && (
            <Row
              title="Course Layout"
              end={
                <ChoiceMenu
                  label="Course Layout"
                  testId="settings-course-layout"
                  choices={COURSE_LAYOUTS}
                  value={prefs.courseLayout}
                  onChoose={next => saved(onPatchPrefs({ courseLayout: next }), 'course layout')}
                />
              }
            />
          )}
        </RowList>
      </Section>

      <SemaSettingsSection prefs={prefs} onChange={(patch, what) => saved(onPatchPrefs(patch), what)} />

      <Section title="More">
        <RowList>
          <Row
            title="Logo Opens"
            end={
              <CapsuleControl
                choices={LOGO_TARGETS}
                value={prefs.logoClickTarget}
                onChange={next => saved(onPatchPrefs({ logoClickTarget: next }), 'where the Syntax logo goes')}
                ariaLabel="Logo Opens"
                size="small"
                testId="settings-logo-target"
              />
            }
          />
          <Row
            title="Your Account"
            meta="Name, picture, sign-in and backup"
            href="/profile/account"
            onPress={() => onNavigate('/profile/account')}
            end={openMark}
            testId="settings-account"
          />
          <Row
            title="Show the Welcome Again"
            href="/welcome"
            onPress={() => onNavigate('/welcome')}
            end={openMark}
            testId="settings-show-welcome"
          />
        </RowList>
        <Slot id="settings.end@1" model={{}} className="sx-set-slot" />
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
          if (saved(onResetAllSettings(), 'every setting back to the start')) {
            setIntroOnOpen(readIntroOnOpen())
            onNotice?.('Settings reset')
          }
        }}
      />
    </>
  )
}
