import { afterEach, describe, expect, it } from 'vitest'
import {
  BUILTIN_CATEGORIES,
  deriveCategoryInitials,
  listCategories,
  registerCategory,
  resetModCategories,
  resolveCategory,
  unregisterCategory,
} from '../ui/planet'

afterEach(() => {
  resetModCategories()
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
