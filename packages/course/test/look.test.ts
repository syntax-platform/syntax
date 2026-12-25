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
    expect(pictureFor(['white cooling tower fan', 'blue owl'])).toBe('owl-in-blue')
    expect(pictureFor(['green zebra crossing', 'gold cheese wheel'])).toBe('cheese-wedge-in-gold')
    expect(pictureFor(['gold logic diagram'])).toBeUndefined()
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
  it('is refused when it fits any course, is only the subject, or is too long for a phone', () => {
    for (const good of ['How Tides Follow the Moon', 'Bake a Cake from Scratch', 'What Is Moving in a Wire']) expect(courseNameProblem(good, 'tides')).toBeUndefined()
    for (const poor of ['Introduction to Knots', 'Knots from Zero', 'Knot Basics', 'Knots: Tie Them Well', 'Knots', 'A Very Long Name That No Phone Could Show'])
      expect(courseNameProblem(poor, 'knots')).toBeTruthy()
  })
})
