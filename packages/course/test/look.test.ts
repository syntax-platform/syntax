import { describe, expect, it } from 'vitest'
import { Id } from '../src/doc.js'
import { courseNameProblem } from '../src/names.js'
import { ICON_NAMES, iconOf, iconsFor, iconSaid, lookFor, pictureAsk } from '../src/icons.js'

describe("a course's icon", () => {
  it('is the one named, under a name a course can keep', () => {
    expect(iconOf({ picture: 'padlock', name: 'Anything' })).toBe('padlock')
    expect(ICON_NAMES.filter(name => !Id.safeParse(name).success)).toEqual([])
  })

  it('comes from what the course is about when the name is not one of ours', () => {
    expect(iconOf({ name: 'Where Two Lines Meet', topic: 'linear systems' })).toBe('crossing-lines')
    expect(iconOf({ picture: 'guillotine-in-red', name: 'The French Revolution' })).not.toBe('open-book')
    expect(iconOf({ picture: 'a gold guitar', name: 'Your First Chords' })).toBe('guitar')
    for (const old of ['gate', 'arc', 'sort', 'mountain', undefined]) expect(ICON_NAMES).toContain(iconOf({ picture: old, name: 'Zzz', subject: 'Math' }))
  })

  it('has others that fit, for a second course that would wear the same', () => {
    expect(iconsFor({ name: 'Right Triangle Sides and Angles', picture: 'set-square-in-white' })).toEqual(['right-triangle', 'acute-angle'])
    expect(iconsFor({ name: 'Trigonometry' })).toEqual(['right-triangle', 'sine-wave'])
  })

  it('is never missing: last it is the one of its subject', () => {
    expect(iconOf({ name: 'Zzz', subject: 'Science' })).toBe('flask')
    expect(iconOf({ name: '' })).toBe('open-book')
  })

  it('has one that fits for every grade 10 topic', () => {
    const topics = {
      'crossing-lines': ['linear systems', 'solving by substitution', 'elimination'],
      midpoint: ['midpoint and length of a line segment'],
      triangles: ['similar triangles'],
      'right-triangle': ['trigonometry', 'Pythagorean theorem'],
      parabola: ['quadratic relations'],
      'x-squared': ['factoring quadratics', 'the quadratic formula', 'completing the square'],
      'element-tile': ['ionic and covalent compounds'],
      flask: ['chemical reactions', 'acids and bases'],
      cell: ['cell division'],
      thermometer: ['climate change'],
      lens: ['lenses', 'refraction'],
      mirror: ['mirrors'],
      loop: ['loops'],
      'if-else': ['if statements'],
      function: ['functions in Python'],
      list: ['lists in Python'],
      padlock: ['logging in safely'],
      masks: ['Macbeth'],
    }
    const wrong = Object.entries(topics).flatMap(([icon, said]) => said.map(topic => [topic, iconOf({ name: 'Zzz', topic }), icon])).filter(([, got, want]) => got !== want)
    expect(wrong).toEqual([])
  })

  it('reads words, and says nothing when it knows none of them', () => {
    expect(iconSaid('two crossing lines')).toBe('crossing-lines')
    expect(iconSaid('zzz')).toBeUndefined()
  })

  it('tells an AI the icons of its subject first', () => {
    expect(pictureAsk('Math')).toContain('crossing-lines')
    expect(pictureAsk('Math')).not.toContain('stethoscope')
  })

  it('gives two courses with one icon their own colours', () => {
    const colours = ['Bread Runs Out', 'The King Falls', 'Paris Rises', 'Six Weeks in June'].map(name => lookFor({ picture: 'crown', name }).colour)
    expect(new Set(colours).size).toBeGreaterThan(1)
  })
})

describe("a course's name", () => {
  it('is found poor when it fits any course, is only the subject, or is too long for a phone', () => {
    for (const [good, topic] of [['How Tides Follow the Moon', 'tides'], ['Bake a Cake from Scratch', 'baking a cake'], ['Price Cuts in Percent', 'percentages']] as const) expect(courseNameProblem(good, topic)).toBeUndefined()
    for (const poor of ['Introduction to Knots', 'Knots from Zero', 'Knot Basics', 'Knots: Tie Them Well', 'Knots', 'A Very Long Name That No Phone Could Show'])
      expect(courseNameProblem(poor, 'knots')).toBeTruthy()
  })

  it('says its subject by a word of its own', () => {
    for (const [hidden, topic] of [['How Shops Change Prices', 'percentages'], ['Who Goes Where?', 'logic puzzles'], ['Make It Work', 'how computers work']] as const) expect(courseNameProblem(hidden, topic)).toMatch('Nobody can tell')
    for (const [said, topic] of [['Crack Logic Puzzles Fast', 'logic puzzles'], ['How One Shot Started WWI', 'World War I'], ['Order Food in Spanish', 'Spanish for travel'], ['Pide Café en Español', 'español'], ['Get AI to Listen', 'artificial intelligence'], ['Find Any Text with Regex', 'regular expressions'], ['分数を分ける', 'fractions'], ['Write a CV They Read', 'writing a CV'], ['Win the Test', 'my grade 9 test']] as const) expect(courseNameProblem(said, topic)).toBeUndefined()
  })
})
