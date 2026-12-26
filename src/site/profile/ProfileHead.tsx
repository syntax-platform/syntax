import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'
import { orbitLayout } from './orbitGeometry'
import { PLANET_PX, ProfileOrbitStage, type StudiedCategoryPlanet } from './ProfileOrbit'
import { useSubjectLight } from './subjectLight'
import { Sun } from './Sun'

/** The outer ring, and the sun in the middle, at each size of banner. */
export const SCENE = { desk: { rings: 420, sun: 40 }, phone: { rings: 240, sun: 24 } } as const

function useScene(isPhone: boolean) {
  const size = isPhone ? 'phone' : 'desk'
  const scene = SCENE[size]
  return useMemo(() => ({ scene, orbit: orbitLayout({ ringsSize: scene.rings, planetMax: PLANET_PX[size].max, clearance: 4 }) }), [scene, size])
}

function Orbit({ categories, isPhone, paused }: Pick<ProfileHeadProps, 'categories' | 'isPhone'> & { paused: boolean }) {
  const { scene, orbit } = useScene(isPhone)
  const light = useSubjectLight()
  return (
    <ProfileOrbitStage
      ringsSize={scene.rings}
      stageW={orbit.stageW}
      stageH={orbit.stageH}
      centerY={orbit.centerY}
      avatarSize={scene.sun}
      avatar={<Sun size={scene.sun} />}
      categories={categories}
      isPhone={isPhone}
      highlightedCategoryIds={light.lit}
      pinnedCategoryId={light.pinned}
      activeTooltipCategoryId={light.planet}
      paused={paused}
      slowed={light.lit !== null}
      onPlanetHover={light.setHovered}
      onPlanetFocus={light.setFocused}
      onPlanetToggle={light.toggle}
    />
  )
}

export interface ProfileHeadProps {
  /** The learner's picture, or their Sema. */
  picture: ReactNode
  banner: CourseCoverHue
  categories: readonly StudiedCategoryPlanet[]
  isPhone: boolean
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
  children,
}: ProfileHeadProps) {
  const headRef = useRef<HTMLElement | null>(null)
  const [inView, setInView] = useState(true)

  useEffect(() => {
    const head = headRef.current
    if (!head || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(([entry]) => entry && setInView(entry.isIntersecting))
    watch.observe(head)
    return () => watch.disconnect()
  }, [])

  const { scene, orbit } = useScene(isPhone)

  return (
    <header ref={headRef} className="sx-profile-head" data-testid="profile-head" data-visible={inView}>
      <div
        className={`sx-profile-banner sx-lib-hue-${banner}`}
        data-testid="profile-banner"
        data-banner={banner}
        style={{ '--orbit-h': `${orbit.stageH}px` } as CSSProperties}
      >
        <div className="sx-profile-orbit" data-testid="profile-orbit-seam" data-rings={scene.rings}>
          <Orbit categories={categories} isPhone={isPhone} paused={!inView} />
        </div>
      </div>
      <div className="sx-profile-who">
        <div className="sx-profile-picture">{picture}</div>
        {children}
      </div>
    </header>
  )
}
