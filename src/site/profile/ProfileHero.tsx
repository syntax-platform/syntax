import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { PLANET_PX, ProfileOrbitStage, type StudiedCategoryPlanet } from './ProfileOrbit'
import type { PlanetCardData } from './ProfilePlanetCard'
import { heroRingsSize, orbitLayout, ringRatioForAvatar } from './orbitGeometry'
import { useHeroShrink } from './useHeroShrink'

/**
 * Profile's hero, signed in and signed out (owner, 2026-12-09): no cutout
 * tabs, one clean, huge orbit at the top of the page on the page's own
 * background, the largest planets riding it. What goes above it (Sign in)
 * and under it (the name) comes in as `above` and `children`. As the page
 * scrolls, the orbit gets smaller toward the content below (useHeroShrink).
 * The orbit pauses only when it is off screen or the tab is hidden; a
 * highlighted planet slows it, never stops it (N45, N46).
 */
export interface ProfileHeroProps {
  avatar: ReactNode
  /** Width of the avatar circle in px. */
  avatarSize: number
  categories: readonly StudiedCategoryPlanet[]
  isPhone: boolean
  /** Window height in px, for the ring's size on short windows. */
  viewportHeight: number
  /** Height the first screen keeps for the bar and everything around the orbit. */
  heightReserve: number
  /** Largest outer ring (desk, phone). */
  maxRings?: { desk: number; phone: number }
  /** Planets drawn in grey: nothing studied yet (signed out). */
  grey?: boolean
  highlightedCategoryIds?: ReadonlySet<string> | null
  pinnedCategoryId?: string | null
  activeTooltipCategoryId?: string | null
  slowed?: boolean
  onPlanetHover?: (id: string | null) => void
  onPlanetFocus?: (id: string | null) => void
  onPlanetToggle?: (id: string) => void
  /** What each planet's card shows, and what its action does. */
  planetCards?: ReadonlyMap<string, PlanetCardData>
  onPlanetOpen?: (data: PlanetCardData) => void
  /** Reports whether the hero is on screen (and the tab visible). */
  onVisibleChange?: (visible: boolean) => void
  above?: ReactNode
  children?: ReactNode
  testId?: string
}

const noop = () => {}

/**
 * The avatar at the centre of the orbit (owner, 2026-12-09 13:50: "make the
 * planet and profile in the centre bigger"; it gets smaller as the page
 * scrolls, with the orbit).
 */
export const AVATAR_PX = { desk: 184, phone: 136 } as const

export function ProfileHero({
  avatar,
  avatarSize,
  categories,
  isPhone,
  viewportHeight,
  heightReserve,
  maxRings = { desk: 660, phone: 360 },
  grey = false,
  highlightedCategoryIds = null,
  pinnedCategoryId = null,
  activeTooltipCategoryId = null,
  slowed = false,
  onPlanetHover = noop,
  onPlanetFocus = noop,
  onPlanetToggle = noop,
  planetCards,
  onPlanetOpen,
  onVisibleChange,
  above,
  children,
  testId = 'profile-hero',
}: ProfileHeroProps) {
  const heroRef = useRef<HTMLElement | null>(null)
  const stageWrapRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  const [inView, setInView] = useState(true)
  const pageVisible = usePageVisible()
  useHeroShrink(heroRef)

  useEffect(() => {
    const el = stageWrapRef.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      setWidth(prev => (prev === w ? prev : w))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = heroRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin: '120px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const visible = inView && pageVisible
  useEffect(() => {
    onVisibleChange?.(visible)
  }, [visible, onVisibleChange])

  const planetMax = isPhone ? PLANET_PX.phone.max : PLANET_PX.desk.max
  const clearance = isPhone ? 4 : 8
  const ringsSize = heroRingsSize({
    width,
    viewportHeight,
    heightReserve,
    planetMax,
    clearance,
    min: isPhone ? 240 : 360,
    max: isPhone ? maxRings.phone : maxRings.desk,
  })
  const ringRatio = useMemo(
    () => ringRatioForAvatar(ringsSize, avatarSize, isPhone ? 6 : 14),
    [ringsSize, avatarSize, isPhone],
  )

  const orbit = useMemo(
    () => orbitLayout({ ringsSize, planetMax, clearance, ringRatio }),
    [ringsSize, planetMax, clearance, ringRatio],
  )

  return (
    <header
      ref={heroRef}
      className="sx-profile-hero"
      data-testid={testId}
      data-phone={isPhone ? 'true' : undefined}
      data-hero-visible={visible ? 'true' : 'false'}
      style={{ '--sx-hero-stage': `${orbit.stageH}px` } as CSSProperties}
    >
      {above}
      <div ref={stageWrapRef} className="sx-profile-hero-stage" data-testid="profile-orbit-seam" data-rings={ringsSize}>
        <div className="sx-profile-hero-orbit" data-grey={grey ? 'true' : undefined}>
          <ProfileOrbitStage
            ringsSize={ringsSize}
            stageW={orbit.stageW}
            stageH={orbit.stageH}
            centerY={orbit.centerY}
            grey={grey}
            avatarSize={avatarSize}
            ringRatio={ringRatio}
            avatar={avatar}
            categories={categories}
            isPhone={isPhone}
            highlightedCategoryIds={highlightedCategoryIds}
            pinnedCategoryId={pinnedCategoryId}
            activeTooltipCategoryId={activeTooltipCategoryId}
            paused={!visible}
            slowed={slowed}
            onPlanetHover={onPlanetHover}
            onPlanetFocus={onPlanetFocus}
            onPlanetToggle={onPlanetToggle}
            planetCards={planetCards}
            onPlanetOpen={onPlanetOpen}
            viewW={width}
          />
        </div>
      </div>
      {children}
    </header>
  )
}
