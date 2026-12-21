// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenu.cs (centered logo, background parallax, Escape to close)
//   vendor/osu/osu/osu.Game/Screens/Menu/ButtonSystem.cs (TopLevel state toggle: logo shifts left, slanted buttons fan out)
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenuButton.cs (sheared parallelogram buttons with accent strip and hover bloom)
//   vendor/osu/osu/osu.Game/Screens/Menu/OsuLogo.cs (beating circular emblem with outer ripple rings)
// Uses Syntax's own S emblem and destinations: Learn, Community, Create, Profile, Settings.

import { Compass, Play, Settings, User, Wand2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { SiteCourse } from '../courses'
import { BackgroundScreenBeatmap } from '../library/carousel/BackgroundScreenBeatmap'
import { easingVars } from '../library/carousel/Easing'
import { colourProviderVars } from '../library/carousel/OsuColour'
import { SHEAR_DEGREES } from '../library/carousel/SongSelect'
import type { YourLesson } from '../library/yours'
import { usePrefersReducedMotion } from '../ui/useMedia'
import './osu-shell.css'

export interface MainMenuProps {
  featuredCourse: SiteCourse | null
  onNavigate: (path: string) => void
}

interface MenuAction {
  id: string
  label: string
  path: string
  colour: string
  icon: LucideIcon
}

const MENU_ACTIONS: readonly MenuAction[] = [
  { id: 'learn', label: 'Learn', path: '/library', colour: '#66ccff', icon: Play },
  { id: 'community', label: 'Community', path: '/settings/community', colour: '#b3ff66', icon: Compass },
  { id: 'create', label: 'Create', path: '/create', colour: '#ffd966', icon: Wand2 },
  { id: 'profile', label: 'Profile', path: '/profile', colour: '#ff66ab', icon: User },
  { id: 'settings', label: 'Settings', path: '/settings', colour: '#a38cff', icon: Settings },
]

function asYourLesson(course: SiteCourse | null): YourLesson | null {
  if (!course) return null
  return {
    site: course,
    course: {
      id: course.id,
      name: course.name,
      subject: course.subject ?? 'Syntax',
      author: course.author,
      completedLessons: course.progress.completedLessonIds.length,
      totalLessons: course.lessons.length,
      hasOpenedLesson: Boolean(course.progress.lastOpenedLessonId),
      lastOpenedAt: course.progress.lastOpenedAt,
      addedAt: course.addedAt,
      finishedAt: course.progress.finishedAt,
      hue: course.cover.hue,
      art: course.cover.art,
      disabled: !course.enabled,
    },
    origin: course.origin === 'builtin' ? 'syntax' : 'you',
    madeWithAi: course.origin === 'madeWithAi',
  }
}

export function MainMenu({ featuredCourse, onNavigate }: MainMenuProps) {
  const reduced = usePrefersReducedMotion()
  const [open, setOpen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const featured = asYourLesson(featuredCourse)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'Escape' && open) {
        event.preventDefault()
        setOpen(false)
      } else if (!open && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Subtle osu! MainMenu background parallax on desktop pointer movement.
  useEffect(() => {
    if (reduced || typeof window === 'undefined') return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const onPointerMove = (event: PointerEvent) => {
      const stage = stageRef.current
      if (!stage) return
      const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5
      const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5
      stage.style.setProperty('--mm-px', `${(-nx * 18).toFixed(2)}px`)
      stage.style.setProperty('--mm-py', `${(-ny * 12).toFixed(2)}px`)
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [reduced])

  const style = {
    ...colourProviderVars(),
    ...easingVars(),
    '--shear': `${SHEAR_DEGREES}deg`,
  } as CSSProperties

  return (
    <main
      ref={stageRef}
      className="osu-main-menu"
      data-open={open || undefined}
      style={style}
      data-testid="osu-main-menu"
      onClick={event => {
        if (open && event.target === event.currentTarget) setOpen(false)
      }}
    >
      <div className="osu-main-menu-bg" aria-hidden="true">
        <BackgroundScreenBeatmap lesson={featured} />
      </div>
      <div className="osu-main-menu-vignette" aria-hidden="true" />

      <div className="osu-button-system" data-open={open || undefined}>
        <div className="osu-button-bar" aria-hidden={!open}>
          <nav className="osu-menu-buttons" aria-label="Main Menu">
            {MENU_ACTIONS.map((action, index) => {
              const Icon = action.icon
              return (
                <button
                  key={action.id}
                  type="button"
                  className="osu-menu-btn"
                  tabIndex={open ? 0 : -1}
                  style={
                    {
                      '--btn-accent': action.colour,
                      '--btn-index': index,
                    } as CSSProperties
                  }
                  onClick={() => onNavigate(action.path)}
                  data-testid={`osu-menu-${action.id}`}
                >
                  <span className="osu-menu-btn-inner">
                    <Icon size={20} strokeWidth={2.3} aria-hidden="true" />
                    <span>{action.label}</span>
                  </span>
                </button>
              )
            })}
          </nav>
        </div>

        <button
          type="button"
          className="osu-logo-button"
          aria-expanded={open}
          aria-label={open ? 'Close Menu' : 'Open Syntax Menu'}
          onClick={() => setOpen(prev => !prev)}
          data-testid="osu-logo-button"
        >
          <span className="osu-logo-ripple osu-logo-ripple-1" aria-hidden="true" />
          <span className="osu-logo-ripple osu-logo-ripple-2" aria-hidden="true" />
          <span className="osu-logo-disc" aria-hidden="true">
            <span className="osu-logo-ring" />
            <span className="osu-logo-letter">S</span>
          </span>
        </button>
      </div>

      {!open && (
        <p className="osu-main-menu-hint" aria-hidden="true">
          Click the logo to begin
        </p>
      )}
    </main>
  )
}
