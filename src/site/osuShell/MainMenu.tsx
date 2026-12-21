// Converted line-by-line from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenu.cs (atmospheric background + parallax, Escape to close)
//   vendor/osu/osu/osu.Game/Screens/Menu/ButtonArea.cs (BUTTON_AREA_HEIGHT = 100, full-width Gray(50) charcoal bar,
//     scaleY 0 -> 1 over 400ms OutQuint, horizontal flow with -WEDGE_WIDTH overlap)
//   vendor/osu/osu/osu.Game/Screens/Menu/ButtonSystem.cs (BUTTON_WIDTH = 140, WEDGE_WIDTH = 20, Settings on left of
//     logo, solid-colored slanted action wedges on right, logo docks at Scale = 0.74)
//   vendor/osu/osu/osu.Game/Screens/Menu/MainMenuButton.cs (solid-colored slanted trapezoid wedges expanding 1.5x on
//     hover with OutElastic, icon hover bounce, additive white press flash)
//   vendor/osu/osu/osu.Game/Screens/Menu/OsuLogo.cs & LogoVisualisation.cs (beating glossy Syntax S logo with
//     200-bar glowing additive visualiser ring and expanding ripples)
//   vendor/osu/osu/osu.Game/Graphics/Containers/ParallaxContainer.cs (DEFAULT_PARALLAX_AMOUNT = 0.02)

import { Compass, Play, Settings, User, Wand2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { SiteCourse } from '../courses'
import { easingVars } from '../library/carousel/Easing'
import { colourProviderVars } from '../library/carousel/OsuColour'
import { SHEAR_DEGREES } from '../library/carousel/SongSelect'
import { PixelSceneCanvas } from '../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { LogoVisualisation } from '../welcome/intro/LogoVisualisation'
import './osu-shell.css'

export interface MainMenuProps {
  featuredCourse: SiteCourse | null
  onNavigate: (path: string) => void
  onOpenSettings: () => void
}

interface RightMenuAction {
  id: string
  label: string
  path: string
  colour: string
  icon: LucideIcon
}

/** ButtonSystem.cs: solid-colored slanted trapezoid wedges to the right of the S logo. */
const RIGHT_ACTIONS: readonly RightMenuAction[] = [
  { id: 'learn', label: 'Learn', path: '/library', colour: '#6644cc', icon: Play },
  { id: 'community', label: 'Community', path: '/settings/community', colour: '#8844cc', icon: Compass },
  { id: 'create', label: 'Create', path: '/create', colour: '#ee3399', icon: Wand2 },
  { id: 'profile', label: 'Profile', path: '/profile', colour: '#e07a24', icon: User },
]

/** Show a subtle bottom hint only if the user sits idle on the closed logo for > 4.5s. */
const IDLE_HINT_MS = 4500

export function MainMenu({ featuredCourse, onNavigate, onOpenSettings }: MainMenuProps) {
  const reduced = usePrefersReducedMotion()
  const [open, setOpen] = useState(false)
  const [idleHint, setIdleHint] = useState(false)
  const [hovered, setHovered] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const vizCanvasRef = useRef<HTMLCanvasElement>(null)

  // Idle-only hint: never visible on initial load; appears quietly only after > 4.5s idle on closed logo.
  useEffect(() => {
    if (open || hovered) {
      setIdleHint(false)
      return
    }
    const timer = window.setTimeout(() => setIdleHint(true), IDLE_HINT_MS)
    return () => window.clearTimeout(timer)
  }, [open, hovered])

  // Keyboard shortcuts matching ButtonSystem.cs
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (document.querySelector('[role="dialog"][data-open]')) return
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

  // ParallaxContainer.DEFAULT_PARALLAX_AMOUNT = 0.02 (zero React state writes).
  useEffect(() => {
    if (reduced || typeof window === 'undefined') return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const onPointerMove = (event: PointerEvent) => {
      const stage = stageRef.current
      if (!stage) return
      const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5
      const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5
      stage.style.setProperty('--mm-px', `${(-nx * window.innerWidth * 0.02).toFixed(2)}px`)
      stage.style.setProperty('--mm-py', `${(-ny * window.innerHeight * 0.02).toFixed(2)}px`)
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [reduced])

  // Real 200-bar glowing LogoVisualisation ring (reusing src/site/welcome/intro/LogoVisualisation.ts).
  useEffect(() => {
    const canvas = vizCanvasRef.current
    if (!canvas || reduced) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const size = 460
    canvas.width = size * dpr
    canvas.height = size * dpr
    const viz = new LogoVisualisation(218, [130, 210, 255])
    let raf = 0
    const start = performance.now()
    const loop = (now: number) => {
      // Loop smoothly across the 43-frame piano amplitude table so the 200-bar ring breathes continuously.
      const t = (now - start) % 2100
      viz.update(t)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, size, size)
      ctx.translate(size / 2, size / 2)
      viz.draw(ctx, 0.95)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [reduced])

  const handleLogoClick = () => {
    if (!open) {
      setOpen(true)
    } else {
      // ButtonSystem.onOsuLogo: clicking the logo while TopLevel is open enters Learn (SongSelect).
      onNavigate('/library')
    }
  }

  const scene = featuredCourse
    ? sceneForLesson(featuredCourse.id, featuredCourse.cover.art)
    : 'orbits-and-gravity'
  const hue = featuredCourse?.cover.hue ?? 'blue'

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
      {/* ParallaxContainer + atmospheric dimmed/blurred course artwork (never flat black) */}
      <div className="osu-main-menu-bg" aria-hidden="true">
        <div className="osu-main-menu-art">
          <PixelSceneCanvas scene={scene} hue={hue} dark still />
        </div>
        <div className="osu-main-menu-triangles" />
      </div>
      <div className="osu-main-menu-vignette" aria-hidden="true" />

      {/* ButtonSystem + full-width charcoal ButtonArea (100u tall) */}
      <div className="osu-button-system" data-open={open || undefined}>
        <div className="osu-button-area-bg" aria-hidden="true" />

        <div className="osu-button-flow">
          {/* Left of S logo: Settings trapezoid (ButtonSystem.cs:114, Color4(85, 85, 85, 255)) */}
          <div className="osu-menu-cluster osu-menu-cluster-left" aria-hidden={!open}>
            <button
              type="button"
              className="osu-menu-wedge"
              tabIndex={open ? 0 : -1}
              style={{ '--wedge-colour': '#555555', '--btn-index': 0 } as CSSProperties}
              onClick={onOpenSettings}
              data-testid="osu-menu-settings"
            >
              <span className="osu-menu-wedge-bg" aria-hidden="true" />
              <span className="osu-menu-wedge-flash" aria-hidden="true" />
              <span className="osu-menu-wedge-content">
                <Settings className="osu-menu-wedge-icon" size={28} strokeWidth={2.1} aria-hidden="true" />
                <span className="osu-menu-wedge-label">Settings</span>
              </span>
            </button>
          </div>

          {/* Center S logo with 200-bar LogoVisualisation ring + ripples (docks at Scale = 0.74 when open) */}
          <div className="osu-logo-slot">
            <canvas ref={vizCanvasRef} className="osu-logo-viz" aria-hidden="true" />
            <button
              type="button"
              className="osu-logo-button"
              aria-expanded={open}
              aria-label={open ? 'Open Learn' : 'Open Syntax Menu'}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onClick={handleLogoClick}
              data-testid="osu-logo-button"
            >
              <span className="osu-logo-ripple osu-logo-ripple-1" aria-hidden="true" />
              <span className="osu-logo-ripple osu-logo-ripple-2" aria-hidden="true" />
              <span className="osu-logo-disc" aria-hidden="true">
                <span className="osu-logo-gloss" />
                <span className="osu-logo-ring" />
                <span className="osu-logo-letter">S</span>
              </span>
            </button>
          </div>

          {/* Right of S logo: solid-colored slanted osu! trapezoids (Learn, Community, Create, Profile) */}
          <nav className="osu-menu-cluster osu-menu-cluster-right" aria-label="Main Menu" aria-hidden={!open}>
            {RIGHT_ACTIONS.map((action, index) => {
              const Icon = action.icon
              return (
                <button
                  key={action.id}
                  type="button"
                  className="osu-menu-wedge"
                  tabIndex={open ? 0 : -1}
                  style={
                    {
                      '--wedge-colour': action.colour,
                      '--btn-index': index + 1,
                    } as CSSProperties
                  }
                  onClick={() => onNavigate(action.path)}
                  data-testid={`osu-menu-${action.id}`}
                >
                  <span className="osu-menu-wedge-bg" aria-hidden="true" />
                  <span className="osu-menu-wedge-flash" aria-hidden="true" />
                  <span className="osu-menu-wedge-content">
                    <Icon className="osu-menu-wedge-icon" size={28} strokeWidth={2.1} aria-hidden="true" />
                    <span className="osu-menu-wedge-label">{action.label}</span>
                  </span>
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      {idleHint && !open && (
        <p className="osu-main-menu-hint" aria-hidden="true">
          Click the logo
        </p>
      )}
    </main>
  )
}
