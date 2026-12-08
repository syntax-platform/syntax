import type { ReactNode } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'

export interface OrbitPlanet {
  id: string
  name: string
  hue: CourseCoverHue
}

/**
 * The learner at the center of a small solar system: the avatar in a circle,
 * three rings around it, and the learner's courses as planets travelling on
 * them. Rings turn with transform only, at different speeds and directions,
 * and stand still under reduced motion. Purely decorative: the names are in
 * the page below for readers.
 */
export function ProfileOrbit({ planets, children }: { planets: readonly OrbitPlanet[]; children: ReactNode }) {
  // Up to six planets: two per ring, opposite each other, offset ring to ring.
  const rings = [0, 1, 2].map(ring => planets.filter((_, i) => i % 3 === ring).slice(0, 2))

  return (
    <div className="sx-orbit" data-testid="profile-orbit">
      <div className="sx-orbit-rings" aria-hidden="true">
        {rings.map((ringPlanets, ring) => (
          <div key={ring} className={`sx-orbit-ring sx-orbit-ring-${ring + 1}`}>
            {ringPlanets.map((planet, i) => (
              <span
                key={planet.id}
                className="sx-orbit-planet"
                title={planet.name}
                style={{
                  ['--planet-ink' as string]: `var(--sx-cov-${planet.hue}-ln)`,
                  ['--planet-bg' as string]: `var(--sx-cov-${planet.hue}-md)`,
                  ['--angle' as string]: `${i * 180 + ring * 50}deg`,
                }}
              />
            ))}
          </div>
        ))}
        <div className="sx-orbit-ring sx-orbit-ring-4" />
        <div className="sx-orbit-ring sx-orbit-ring-5" />
      </div>
      <div className="sx-orbit-core">{children}</div>
    </div>
  )
}

/** Bytes this site keeps in localStorage, counted as UTF-16 (two bytes a character). */
export function measureLocalStorageBytes(): number | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    let chars = 0
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key === null) continue
      chars += key.length + (window.localStorage.getItem(key)?.length ?? 0)
    }
    return chars * 2
  } catch {
    return null
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
