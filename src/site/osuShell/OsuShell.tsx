// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Screens/OsuScreenStack.cs (screen stack rooted at MainMenu)
//   vendor/osu/osu/osu.Game/Screens/Footer/ScreenFooter.cs (bottom-left sheared Back button)
// Replaces the classic Home | Library top nav bar when the osu! Experience Lab is enabled,
// hosting MainMenu at '/' and every Syntax screen with a consistent Back-to-MainMenu footer.

import { ArrowLeft } from 'lucide-react'
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { SiteCourse } from '../courses'
import { easingVars } from '../library/carousel/Easing'
import { colourProviderVars } from '../library/carousel/OsuColour'
import { SHEAR_DEGREES } from '../library/carousel/SongSelect'
import { MainMenu } from './MainMenu'
import './osu-shell.css'

export interface OsuShellProps {
  path: string
  featuredCourse: SiteCourse | null
  onNavigate: (path: string) => void
  children: ReactNode
}

export function OsuShell({ path, featuredCourse, onNavigate, children }: OsuShellProps) {
  const isMainMenu = path === '/' || path === '/home'
  const isSongSelect = path === '/library' || path.startsWith('/library?')

  // Escape pops back up the ScreenStack to MainMenu when not typing in an input or inside an open dialog.
  useEffect(() => {
    if (isMainMenu) return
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
  }, [isMainMenu, onNavigate])

  const style = {
    ...colourProviderVars(),
    ...easingVars(),
    '--shear': `${SHEAR_DEGREES}deg`,
  } as CSSProperties

  return (
    <div className="osu-shell" style={style} data-testid="osu-shell" data-song-select={isSongSelect || undefined}>
      {isMainMenu ? (
        <MainMenu featuredCourse={featuredCourse} onNavigate={onNavigate} />
      ) : (
        <>
          <div className="osu-shell-screen" data-full-bleed={isSongSelect || undefined}>
            {children}
          </div>
          <div className="osu-shell-footer">
            <button
              type="button"
              className="osu-shell-back"
              onClick={() => onNavigate('/')}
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
  )
}
