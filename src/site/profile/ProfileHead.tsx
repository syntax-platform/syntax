import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import type { CourseCoverHue } from '../library/libraryModel'
import { orbitLayout } from './orbitGeometry'
import { PLANET_PX, ProfileOrbitStage, type StudiedCategoryPlanet } from './ProfileOrbit'
import { Sun } from './Sun'

/** The outer ring, and the sun in the middle, at each size of banner. */
const SCENE = { desk: { rings: 420, sun: 40 }, phone: { rings: 240, sun: 24 } } as const

export interface ProfileHeadProps {
  /** The learner's picture, or their Sema. */
  picture: ReactNode
  banner: CourseCoverHue
  categories: readonly StudiedCategoryPlanet[]
  isPhone: boolean
  highlightedCategoryIds: ReadonlySet<string> | null
  pinnedCategoryId: string | null
  activeTooltipCategoryId: string | null
  onPlanetHover: (id: string | null) => void
  onPlanetFocus: (id: string | null) => void
  onPlanetToggle: (id: string) => void
  /** Reports whether the head is on screen (and the tab visible). */
  onVisibleChange?: (visible: boolean) => void
  /** The name, what stands under it, and the keys. */
  children: ReactNode
}

/**
 * The top of Profile: a banner where each subject studied is a planet going round a sun, the picture over its lower
 * edge, then the name. A highlighted planet slows the orbit and never stops it (N45, N46); nothing moves off screen.
 */
export function ProfileHead({
  picture,
  banner,
  categories,
  isPhone,
  highlightedCategoryIds,
  pinnedCategoryId,
  activeTooltipCategoryId,
  onPlanetHover,
  onPlanetFocus,
  onPlanetToggle,
  onVisibleChange,
  children,
}: ProfileHeadProps) {
  const headRef = useRef<HTMLElement | null>(null)
  const [inView, setInView] = useState(true)
  const visible = usePageVisible() && inView

  useEffect(() => {
    const head = headRef.current
    if (!head || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(([entry]) => entry && setInView(entry.isIntersecting))
    watch.observe(head)
    return () => watch.disconnect()
  }, [])

  useEffect(() => onVisibleChange?.(visible), [visible, onVisibleChange])

  const scene = isPhone ? SCENE.phone : SCENE.desk
  const planetMax = isPhone ? PLANET_PX.phone.max : PLANET_PX.desk.max
  const orbit = useMemo(() => orbitLayout({ ringsSize: scene.rings, planetMax, clearance: 4 }), [scene, planetMax])

  return (
    <header ref={headRef} className="sx-profile-head" data-testid="profile-head" data-visible={visible}>
      <div
        className={`sx-profile-banner sx-lib-hue-${banner}`}
        data-testid="profile-banner"
        data-banner={banner}
        style={{ '--orbit-h': `${orbit.stageH}px` } as CSSProperties}
      >
        <div className="sx-profile-orbit" data-testid="profile-orbit-seam" data-rings={scene.rings}>
          <ProfileOrbitStage
            ringsSize={scene.rings}
            stageW={orbit.stageW}
            stageH={orbit.stageH}
            centerY={orbit.centerY}
            avatarSize={scene.sun}
            avatar={<Sun size={scene.sun} />}
            categories={categories}
            isPhone={isPhone}
            highlightedCategoryIds={highlightedCategoryIds}
            pinnedCategoryId={pinnedCategoryId}
            activeTooltipCategoryId={activeTooltipCategoryId}
            paused={!visible}
            slowed={highlightedCategoryIds !== null}
            onPlanetHover={onPlanetHover}
            onPlanetFocus={onPlanetFocus}
            onPlanetToggle={onPlanetToggle}
          />
        </div>
      </div>
      <div className="sx-profile-who">
        <div className="sx-profile-picture">{picture}</div>
        {children}
      </div>
    </header>
  )
}
