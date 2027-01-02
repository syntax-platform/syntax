import { describe, expect, it } from 'vitest'
import { Id } from '../src/doc.js'
import { courseNameProblem } from '../src/names.js'
import { ALSO, lookFor, pictureFor } from '../src/pictures.js'
import { SHAPE_NAMES } from '../src/shape-names.js'

describe("a course's picture", () => {
  it('finds the thing that is meant, in the words an AI uses', () => {
    expect(pictureFor(['red guillotine'])).toBe('guillotine-in-red')
    expect(pictureFor(['brown leather suitcase'])).toBe('suitcase-in-brown')
    expect(pictureFor(['gold double helix'])).toBe('dna1-in-gold')
    expect(pictureFor(['green python figurine'])).toBe('snake-in-green')
    expect(pictureFor(['gold crown on a cushion'])).toBe('queen-crown-in-gold')
    expect(pictureFor(['red yarn ball'])).toBe('wool-in-red')
  })

  it('takes the next choice before one that only shares a word', () => {
    expect(pictureFor(['white cooling tower tray', 'blue owl'])).toBe('owl-in-blue')
    expect(pictureFor(['green zebra crossing', 'gold cheese wheel'])).toBe('cheese-wedge-in-gold')
    expect(pictureFor(['gold logic diagram'])).toBeUndefined()
    expect(pictureFor(['white scale model', 'red brick wall'])).toBe('brick-wall-in-red')
  })

  it('is not misled by a word with two meanings, nor by what an AI adds at the end', () => {
    expect(pictureFor(['gold letter Å'])).toBe('format-letter-case-in-gold')
    expect(pictureFor(['white letter C', 'green leaf'])).toBe('linden-leaf-in-green')
    expect(pictureFor(['red crochet hook', 'blue yarn ball'])).toBe('wool-in-blue')
    expect(pictureFor(['white embroidery hoop', 'gold embroidery needle'])).toBe('sewing-needle-in-gold')
    expect(pictureFor(['red first aid cross'])).toBe('medical-bag-in-red')
    expect(pictureFor(['blue thyroid gland', 'gold gear', 'red saxophone'])).toBe('saxophone-in-red')
    expect(pictureFor(['blue thyroid gland', 'gold gear'])).toBe('cog-in-gold')
  })

  it('shows the subject itself when that is a thing, and a letter in its own script', () => {
    expect(pictureFor(['red blood drop'], 'the kidneys')).toBe('kidneys-in-red')
    expect(pictureFor(['red scratch', 'gold microphone'], 'hip hop')).toBe('microphone-in-gold')
    expect(pictureFor(['gold letter \u03c1'])).toBe('alphabet-greek-in-gold')
    expect(pictureFor(["blue ship's wheel"])).toBe('ship-wheel-in-blue')
  })

  it('knows the signs a subject is written with', () => {
    expect(pictureFor(['white angle brackets'])).toBe('code-tags-in-white')
    expect(pictureFor(['blue percent sign'])).toBe('percent-in-blue')
    expect(pictureFor(['gold Venn diagram'])).toBe('set-center-in-gold')
    expect(pictureFor(['red hiragana character'])).toBe('syllabary-hiragana-in-red')
    expect(pictureFor(['red electric guitar'])).toBe('guitar-electric-in-red')
  })

  it('never shows what would fit any course', () => {
    for (const any of ['red book', 'gold star', 'white brain', 'open book']) expect(pictureFor([any])).toBeUndefined()
  })

  it('only points to shapes there are, under names a course can keep', () => {
    const shapes = SHAPE_NAMES.trim().split('\n')
    expect(Object.keys(ALSO).filter(shape => !shapes.includes(shape))).toEqual([])
    expect(shapes.filter(shape => !Id.safeParse(`${shape}-in-white`).success)).toEqual([])
  })

  it('gives two courses with one picture their own colours', () => {
    const colours = ['Bread Runs Out', 'The King Falls', 'Paris Rises', 'Six Weeks in June'].map(name => lookFor(['red guillotine'], name).colour)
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
