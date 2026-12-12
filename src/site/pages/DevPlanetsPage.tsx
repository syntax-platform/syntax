import { useEffect, useState } from 'react'
import {
  BUILTIN_CATEGORIES,
  Planet,
  planetSizeFor,
  resolveCategory,
  resolvePlanetMetrics,
} from '../ui/planet'
import './devPlanets.css'

const UNKNOWN_CATEGORIES = [
  'Quantum Biology',
  'Art History',
  'Music Theory',
] as const

const SIZE_STOPS = [16, 20, 24, 32, 40, 48, 56, 64, 72] as const

const ORBIT_SAMPLES = [
  { category: 'Math', lessons: 32, ring: 1, angleDeg: -38 },
  { category: 'Computing', lessons: 24, ring: 1, angleDeg: 142 },
  { category: 'Physics', lessons: 16, ring: 2, angleDeg: 28 },
  { category: 'Data', lessons: 12, ring: 2, angleDeg: 208 },
  { category: 'Logic', lessons: 8, ring: 3, angleDeg: -102 },
  { category: 'Quantum Biology', lessons: 5, ring: 3, angleDeg: 78 },
] as const

const ORBIT_MAX_LESSONS = Math.max(...ORBIT_SAMPLES.map(s => s.lessons))
const ORBIT_RING_RADII = [108, 146, 184] as const

export function DevPlanetsPage() {
  const [paused, setPaused] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
      ? 'dark'
      : 'light',
  )
  const [hoveredOrbit, setHoveredOrbit] = useState<string | null>(null)
  const [dpr, setDpr] = useState<number>(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  )

  useEffect(() => {
    const updateDpr = () => setDpr(window.devicePixelRatio || 1)
    window.addEventListener('resize', updateDpr)
    return () => window.removeEventListener('resize', updateDpr)
  }, [])

  const applyTheme = (next: 'light' | 'dark') => {
    setTheme(next)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
  }

  return (
    <section className="sx-dev-planets-page" data-testid="page-dev-planets">
      <header className="sx-island sx-dev-planets-header">
        <div className="sx-dev-planets-title-row">
          <div>
            <h1>Planets and category registry</h1>
            <p className="sx-dev-planets-sub">
              Dev preview of built-in categories, auto-generated unknown subjects, sizes 16 to 72 CSS px,
              highlight state, light and dark palettes, and an orbit demo around a 144 px avatar circle.
              Current display ratio: {dpr}x.
            </p>
          </div>
          <div className="sx-dev-planets-controls">
            <div className="sx-dev-planets-control-group" role="group" aria-label="Planet motion">
              <button
                type="button"
                className={`sx-dev-planets-pill${!paused ? ' is-active' : ''}`}
                onClick={() => setPaused(false)}
              >
                Rotating
              </button>
              <button
                type="button"
                className={`sx-dev-planets-pill${paused ? ' is-active' : ''}`}
                onClick={() => setPaused(true)}
              >
                Still
              </button>
            </div>
            <div className="sx-dev-planets-control-group" role="group" aria-label="Theme preview">
              <button
                type="button"
                className={`sx-dev-planets-pill${theme === 'light' ? ' is-active' : ''}`}
                onClick={() => applyTheme('light')}
              >
                Light
              </button>
              <button
                type="button"
                className={`sx-dev-planets-pill${theme === 'dark' ? ' is-active' : ''}`}
                onClick={() => applyTheme('dark')}
              >
                Dark
              </button>
            </div>
          </div>
        </div>
      </header>

      <section className="sx-island sx-dev-planets-section" aria-label="Built-in categories">
        <div className="sx-dev-planets-section-head">
          <h2>Built-in categories</h2>
          <span className="sx-dev-planets-meta">
            All {BUILTIN_CATEGORIES.length} registry entries with normal and highlighted states.
          </span>
        </div>
        <div className="sx-dev-planets-grid" data-testid="dev-planets-builtins">
          {BUILTIN_CATEGORIES.map((cat, idx) => (
            <div key={cat.id} className="sx-dev-planet-card" data-testid={`dev-planet-${cat.id}`}>
              <div className="sx-dev-planet-pair">
                <div className="sx-dev-planet-slot">
                  <Planet
                    category={cat.id}
                    size={48}
                    lessons={12 + idx * 3}
                    ring={idx === 0}
                    paused={paused}
                  />
                  <span className="sx-dev-planet-tag">Normal</span>
                </div>
                <div className="sx-dev-planet-slot">
                  <Planet
                    category={cat.id}
                    size={48}
                    lessons={12 + idx * 3}
                    ring={idx === 0}
                    highlighted={true}
                    paused={paused}
                  />
                  <span className="sx-dev-planet-tag">Highlighted</span>
                </div>
              </div>
              <div className="sx-dev-planet-card-name">{cat.name}</div>
              <div className="sx-dev-planet-card-meta">
                <span>{cat.initials}</span>
                <span>{cat.hue}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="sx-island sx-dev-planets-section" aria-label="Unknown categories">
        <div className="sx-dev-planets-section-head">
          <h2>Unknown categories (auto-generated)</h2>
          <span className="sx-dev-planets-meta">
            Stable hash-picked hues and initials for subjects from courses or mods.
          </span>
        </div>
        <div className="sx-dev-planets-grid" data-testid="dev-planets-unknown">
          {UNKNOWN_CATEGORIES.map(name => {
            const resolved = resolveCategory(name)
            return (
              <div key={name} className="sx-dev-planet-card" data-testid={`dev-planet-unknown-${resolved.id}`}>
                <div className="sx-dev-planet-pair">
                  <div className="sx-dev-planet-slot">
                    <Planet category={name} size={48} lessons={7} paused={paused} />
                    <span className="sx-dev-planet-tag">Normal</span>
                  </div>
                  <div className="sx-dev-planet-slot">
                    <Planet category={name} size={48} lessons={7} highlighted={true} paused={paused} />
                    <span className="sx-dev-planet-tag">Highlighted</span>
                  </div>
                </div>
                <div className="sx-dev-planet-card-name">{resolved.name}</div>
                <div className="sx-dev-planet-card-meta">
                  <span>{resolved.initials}</span>
                  <span>{resolved.hue}</span>
                  <span>{resolved.source}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="sx-island sx-dev-planets-section" aria-label="Size scale">
        <div className="sx-dev-planets-section-head">
          <h2>Size scale (16 to 72 CSS px)</h2>
          <span className="sx-dev-planets-meta">
            Integer pixel scaling at 1x and 2x; largest size shown with optional ring.
          </span>
        </div>
        <div className="sx-dev-planets-sizes" data-testid="dev-planets-sizes">
          {SIZE_STOPS.map(size => {
            const withRing = size === 72
            const metrics = resolvePlanetMetrics(size, withRing)
            return (
              <div key={size} className="sx-dev-planet-size-card" data-testid={`dev-planet-size-${size}`}>
                <div className="sx-dev-planet-size-stage">
                  <Planet
                    category="math"
                    size={size}
                    lessons={size}
                    ring={withRing}
                    paused={paused}
                  />
                </div>
                <div className="sx-dev-planet-size-label">{size} px</div>
                <div className="sx-dev-planet-size-meta">
                  {metrics.gridW}x{metrics.gridH} @ {metrics.artPx}x
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="sx-island sx-dev-planets-section" aria-label="Orbit demo">
        <div className="sx-dev-planets-section-head">
          <h2>Orbit demo around a 144 px circle</h2>
          <span className="sx-dev-planets-meta">
            Hover a planet or legend chip to highlight it. Largest category wears a ring.
          </span>
        </div>
        <div className="sx-dev-orbit-layout">
          <div className="sx-dev-orbit-stage" data-testid="dev-planets-orbit">
            <div className="sx-dev-orbit-scene">
              {ORBIT_RING_RADII.map((radius, idx) => (
                <div
                  key={radius}
                  className="sx-dev-orbit-ring"
                  style={{ width: `${radius * 2}px`, height: `${radius * 2}px` }}
                  aria-hidden="true"
                  data-ring={idx + 1}
                />
              ))}
              <div className="sx-dev-orbit-core" aria-label="144 px avatar placeholder">
                <span>144 px</span>
              </div>
              {ORBIT_SAMPLES.map(item => {
                const resolved = resolveCategory(item.category)
                const radius = ORBIT_RING_RADII[item.ring - 1]!
                const rad = (item.angleDeg * Math.PI) / 180
                const x = Math.cos(rad) * radius
                const y = Math.sin(rad) * radius
                const size = planetSizeFor(item.lessons, ORBIT_MAX_LESSONS, 22, 56)
                const isLargest = item.lessons === ORBIT_MAX_LESSONS
                const isHighlighted = hoveredOrbit === resolved.id

                return (
                  <div
                    key={resolved.id}
                    className="sx-dev-orbit-node"
                    style={{
                      transform: `translate(-50%, -50%) translate(${Math.round(x)}px, ${Math.round(y)}px)`,
                    }}
                  >
                    <Planet
                      category={item.category}
                      size={size}
                      lessons={item.lessons}
                      ring={isLargest}
                      highlighted={isHighlighted}
                      paused={paused}
                      onMouseEnter={() => setHoveredOrbit(resolved.id)}
                      onMouseLeave={() => setHoveredOrbit(null)}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div className="sx-dev-orbit-legend" role="list" aria-label="Orbit categories">
            {ORBIT_SAMPLES.map(item => {
              const resolved = resolveCategory(item.category)
              const size = planetSizeFor(item.lessons, ORBIT_MAX_LESSONS, 22, 56)
              const isHighlighted = hoveredOrbit === resolved.id
              return (
                <button
                  key={resolved.id}
                  type="button"
                  role="listitem"
                  className={`sx-dev-orbit-chip${isHighlighted ? ' is-active' : ''}`}
                  onMouseEnter={() => setHoveredOrbit(resolved.id)}
                  onMouseLeave={() => setHoveredOrbit(null)}
                  onFocus={() => setHoveredOrbit(resolved.id)}
                  onBlur={() => setHoveredOrbit(null)}
                >
                  <span
                    className="sx-dev-orbit-dot"
                    style={{ background: resolved.colors.dark }}
                    aria-hidden="true"
                  />
                  <span className="sx-dev-orbit-chip-name">{resolved.name}</span>
                  <span className="sx-dev-orbit-chip-meta">
                    {item.lessons} lessons · {size} px
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>
    </section>
  )
}
