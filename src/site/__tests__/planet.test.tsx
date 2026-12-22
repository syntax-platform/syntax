import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { defineMod, registerMod, replace, unregisterMod } from '../slots/registry'
import {
  BUILTIN_CATEGORIES,
  MAX_PLANET_SIZE,
  MIN_PLANET_SIZE,
  Planet,
  clampPlanetSize,
  deriveCategoryInitials,
  listCategories,
  planetSizeFor,
  registerCategory,
  resetModCategories,
  resolveCategory,
  resolvePlanetMetrics,
  unregisterCategory,
} from '../ui/planet'

afterEach(() => {
  resetModCategories()
  unregisterMod('test-planet-mod')
})

describe('Planet category registry', () => {
  it('provides built-in categories with two-letter initials and cover hue tokens', () => {
    const names = BUILTIN_CATEGORIES.map(c => c.name)
    expect(names).toEqual(
      expect.arrayContaining(['Math', 'Computing', 'Logic', 'Data', 'Physics', 'Science', 'Design', 'Systems']),
    )
    for (const cat of BUILTIN_CATEGORIES) {
      expect(cat.initials).toMatch(/^[A-Z0-9]{2}$/)
      expect(cat.colors.light).toBe(`var(--sx-cov-${cat.hue}-bg)`)
      expect(cat.colors.mid).toBe(`var(--sx-cov-${cat.hue}-md)`)
      expect(cat.colors.dark).toBe(`var(--sx-cov-${cat.hue}-ln)`)
      expect(cat.colors.rim).toBe(`var(--sx-cov-${cat.hue}-ln)`)
    }
    expect(resolveCategory('math').name).toBe('Math')
    expect(resolveCategory('subject:computing').initials).toBe('CS')
  })

  it('generates stable and distinct-ish categories for unknown names', () => {
    const first = resolveCategory('Quantum Biology')
    const repeat = resolveCategory('  quantum   biology ')
    expect(first).toEqual(repeat)
    expect(first.source).toBe('generated')
    expect(first.initials).toBe('QB')
    expect(first.colors.dark).toBe(`var(--sx-cov-${first.hue}-ln)`)

    expect(deriveCategoryInitials('Art History')).toBe('AH')
    expect(deriveCategoryInitials('Robotics')).toBe('RO')

    const unknowns = [
      'Quantum Biology',
      'Art History',
      'Robotics',
      'Music Theory',
      'Organic Chemistry',
      'Game Design',
      'Macroeconomics',
      'Astrophysics',
    ]
    const hues = new Set(unknowns.map(name => resolveCategory(name).hue))
    expect(hues.size).toBeGreaterThanOrEqual(4)
  })

  it('allows mods to register new categories and restyle built-in ones', () => {
    const unregister = registerCategory({
      name: 'Robotics',
      initials: 'RB',
      hue: 'emerald',
      colors: { rim: '#ffffff' },
    })

    const robo = resolveCategory('Robotics')
    expect(robo.source).toBe('mod')
    expect(robo.initials).toBe('RB')
    expect(robo.hue).toBe('emerald')
    expect(robo.colors.rim).toBe('#ffffff')
    expect(robo.colors.dark).toBe('var(--sx-cov-emerald-ln)')
    expect(listCategories().some(c => c.id === 'robotics')).toBe(true)

    registerCategory({
      id: 'math',
      name: 'Mathematics',
      initials: 'MT',
      hue: 'indigo',
    })
    expect(resolveCategory('math').name).toBe('Mathematics')
    expect(resolveCategory('math').initials).toBe('MT')
    expect(resolveCategory('math').hue).toBe('indigo')

    unregister()
    expect(resolveCategory('Robotics').source).toBe('generated')

    unregisterCategory('math')
    expect(resolveCategory('math').name).toBe('Math')
    expect(resolveCategory('math').source).toBe('builtin')
  })
})

describe('planetSizeFor', () => {
  it('scales by square root between min and max bounds', () => {
    expect(planetSizeFor(0, 40, 20, 60)).toBe(20)
    expect(planetSizeFor(-5, 40, 20, 60)).toBe(20)
    expect(planetSizeFor(10, 0, 20, 60)).toBe(20)
    expect(planetSizeFor(Number.NaN, 40, 20, 60)).toBe(20)
    expect(planetSizeFor(40, 40, 20, 60)).toBe(60)
    expect(planetSizeFor(80, 40, 20, 60)).toBe(60)

    // sqrt(1/4) = 0.5 -> exact midpoint between 20 and 60 is 40
    expect(planetSizeFor(10, 40, 20, 60)).toBe(40)
    // sqrt(9/16) = 0.75 -> 20 + 0.75 * 40 = 50
    expect(planetSizeFor(9, 16, 20, 60)).toBe(50)
  })

  it('clamps bounds within supported 16..72 CSS px range', () => {
    expect(MIN_PLANET_SIZE).toBe(16)
    expect(MAX_PLANET_SIZE).toBe(72)
    expect(clampPlanetSize(4)).toBe(16)
    expect(clampPlanetSize(120)).toBe(72)
    expect(planetSizeFor(0, 10, 4, 120)).toBe(16)
    expect(planetSizeFor(10, 10, 4, 120)).toBe(72)
  })

  it('uses integer art pixel scaling across all sizes', () => {
    for (const size of [16, 20, 24, 32, 48, 64, 72]) {
      const m = resolvePlanetMetrics(size, false)
      expect(Number.isInteger(m.artPx) && m.artPx >= 1).toBe(true)
      expect(m.cssW).toBe(m.gridW * m.artPx)
      expect(m.cssH).toBe(m.gridH * m.artPx)
    }
  })
})

describe('Planet component', () => {
  it('renders a canvas with an accessible label including lesson count', () => {
    render(<Planet category="Math" lessons={26} size={48} paused={true} />)
    const canvas = screen.getByRole('img', { name: 'Math, 26 lessons' })
    expect(canvas.tagName).toBe('CANVAS')
    expect(canvas.getAttribute('aria-label')).toBe('Math, 26 lessons')
  })

  it('handles singular lesson, omitted lessons, highlighted state, and mod updates', () => {
    const { container, rerender } = render(
      <Planet category="Robotics" lessons={1} size={32} highlighted={true} paused={true} />,
    )
    expect(screen.getByRole('img', { name: 'Robotics, 1 lesson' })).toBeTruthy()
    const host = container.querySelector('.sx-planet') as HTMLElement
    expect(host.classList.contains('is-highlighted')).toBe(true)
    expect(host.dataset.planetSize).toBe('32')

    act(() => {
      registerCategory({ id: 'robotics', name: 'Robotics Lab', initials: 'RL', hue: 'teal' })
    })
    expect(screen.getByRole('img', { name: 'Robotics Lab, 1 lesson' })).toBeTruthy()

    rerender(<Planet category="Math" paused={true} />)
    expect(screen.getByRole('img', { name: 'Math' })).toBeTruthy()
  })

  it('supports replacing ui.planet@1 through the slots mod system', () => {
    registerMod(
      defineMod({
        id: 'test-planet-mod',
        name: 'Test Planet Mod',
        contributions: [
          replace('ui.planet@1', ({ category, size }) => (
            <span data-testid="custom-planet">
              {category.initials}:{size}
            </span>
          )),
        ],
      }),
    )

    render(<Planet category="Math" size={40} paused={true} />)
    expect(screen.getByTestId('custom-planet').textContent).toBe('MA:40')
  })
})
