// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Screens/OsuScreenStack.cs (screen stack rooted at MainMenu)
//   vendor/osu/osu/osu.Game/Overlays/Toolbar/Toolbar.cs (40px top toolbar)
//   vendor/osu/osu/osu.Game/Overlays/SettingsOverlay.cs (left-edge slide-over settings drawer)
//   vendor/osu/osu/osu.Game/Screens/Footer/ScreenFooter.cs (bottom-left sheared Back button)
// Replaces the classic Home | Library top nav bar when the osu! Experience Lab is enabled.

import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { SiteCourse } from '../courses'
import type { ColorModePreference } from '../core/theme/colorMode'
import { easingVars } from '../library/carousel/Easing'
import { colourProviderVars } from '../library/carousel/OsuColour'
import { SHEAR_DEGREES } from '../library/carousel/SongSelect'
import { MainMenu } from './MainMenu'
import { OsuToolbar } from './OsuToolbar'
import { SettingsOverlay } from './SettingsOverlay'
import './osu-shell.css'

export interface OsuShellProps {
  path: string
  featuredCourse: SiteCourse | null
  userName: string
  colorMode: ColorModePreference
  soundOn: boolean
  onChangeColorMode: (mode: ColorModePreference) => void
  onChangeSound: (next: boolean) => void
  onNavigate: (path: string) => void
  children: ReactNode
}

export function OsuShell({
  path,
  featuredCourse,
  userName,
  colorMode,
  soundOn,
  onChangeColorMode,
  onChangeSound,
  onNavigate,
  children,
}: OsuShellProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const isMainMenu = path === '/' || path === '/home'
  const isSongSelect = path === '/library' || path.startsWith('/library?')

  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  const handleNavigate = useCallback(
    (next: string) => {
      setSettingsOpen(false)
      onNavigate(next)
    },
    [onNavigate],
  )

  const handleQuickSearch = useCallback(() => {
    setSettingsOpen(false)
    if (!isSongSelect) onNavigate('/library')
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('[data-testid="library-search"]')
      input?.focus()
    }, 80)
  }, [isSongSelect, onNavigate])

  // Escape pops back up the ScreenStack to MainMenu when not typing in an input or inside an open dialog.
  useEffect(() => {
    if (isMainMenu || settingsOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (document.querySelector('[role="dialog"], [data-testid="player-loader"]')) return
      event.preventDefault()
      onNavigate('/')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMainMenu, settingsOpen, onNavigate])

  const style = {
    ...colourProviderVars(),
    ...easingVars(),
    '--shear': `${SHEAR_DEGREES}deg`,
  } as CSSProperties

  return (
    <div className="osu-shell" style={style} data-testid="osu-shell" data-song-select={isSongSelect || undefined}>
      <OsuToolbar
        path={path}
        settingsOpen={settingsOpen}
        userName={userName}
        onToggleSettings={() => setSettingsOpen(prev => !prev)}
        onNavigate={handleNavigate}
        onQuickSearch={handleQuickSearch}
      />

      <div className="osu-shell-body">
        {isMainMenu ? (
          <MainMenu
            featuredCourse={featuredCourse}
            onNavigate={handleNavigate}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <>
            <div className="osu-shell-screen" data-full-bleed={isSongSelect || undefined}>
              {children}
            </div>
            <div className="osu-shell-footer">
              <button
                type="button"
                className="osu-shell-back"
                onClick={() => handleNavigate('/')}
                data-testid="osu-shell-back"
              >
                <span className="osu-shell-back-inner">
                  <ArrowLeft size={18} strokeWidth={2.5} aria-hidden="true" />
                  <span>Back</span>
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      <SettingsOverlay
        open={settingsOpen}
        colorMode={colorMode}
        soundOn={soundOn}
        onChangeColorMode={onChangeColorMode}
        onChangeSound={onChangeSound}
        onNavigate={handleNavigate}
        onClose={closeSettings}
      />
    </div>
  )
}
