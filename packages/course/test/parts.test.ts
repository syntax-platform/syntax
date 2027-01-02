import { describe, expect, it } from 'vitest'
import { checkCourse } from '../src/check.js'
import { courseLessonTypes, NOT_WORKED, WORKED_EXAMPLES } from '../src/parts/index.js'
import { examples as keypadExamples } from '../src/parts/keypad/examples.js'
import { workCourse, workPage } from '../src/work/index.js'

const pencils = keypadExamples.find(example => example.id === 'pencils')!.input

function courseWith(page: unknown) {
  return { schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [page] }] }
}

describe('question parts as lesson types', () => {
  it('registers keypad and build-from-tiles beside the core kinds', () => {
    expect(courseLessonTypes().names()).toEqual([
      'build-from-tiles',
      'change-and-see',
      'choose-many',
      'choose-one',
      'choose-points',
      'drive-rover',
      'fill-gaps',
      'introduction',
      'keypad',
      'logic-gates',
      'match-pairs',
      'maths-simulation',
      'move-shape',
      'passage',
      'plot',
      'problem',
      'put-in-order',
      'read-code',
      'run-code',
      'science-simulation',
      'solution',
      'solve-clues',
      'take-hold',
      'text',
      'workspace',
      'write-code',
    ])
  })

  it('works a keypad question out, the same as the checked example', () => {
    const result = workCourse(courseWith({ id: 'q', kind: 'keypad', input: pencils }))
    expect(result.problems).toEqual([])
    expect(result.worked).toBe(1)
    const page = (result.course as any).lessons[0].pages[0]
    expect(page.input).toEqual(WORKED_EXAMPLES.keypad)
    expect(checkCourse(result.course, courseLessonTypes()).ok).toBe(true)
  })

  it('refuses a page that was never worked out, naming the command', () => {
    const result = checkCourse(courseWith({ id: 'q', kind: 'keypad', input: pencils }), courseLessonTypes())
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems.map(p => p.message)).toContain(NOT_WORKED)
  })

  it('makes "worked" again, so a hand-written one never gets through', () => {
    const result = workPage('keypad', { ...(pencils as object), worked: { shown: ['9', '9', '9'] } })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.input).toEqual(WORKED_EXAMPLES.keypad)
  })

  it('works out a fraction built from two gaps, and refuses a gap in half of one', () => {
    const built = (line: string) => workPage('build-from-tiles', { prompt: 'Build the sine.', line, tiles: ['4', '8', '6.9'] })
    const sine = built('\\sin 30^\\circ = \\frac{?}{?}')
    expect(sine.ok && (sine.input as any).worked.right).toEqual(['0.1'])
    expect(built('\\sin 30^\\circ = \\frac{? + 1}{?}').ok).toBe(false)
  })

  it('reads the inverse of a sine as the angle, not as 1 over the sine', () => {
    const angle = workPage('build-from-tiles', { prompt: 'Build the angle.', line: '\\sin^{-1} \\frac{?}{?} = ?', tiles: ['6', '12', '30^\\circ', '60^\\circ'] })
    expect(angle.ok && (angle.input as any).worked.right).toEqual(['0.1.2'])
  })

  it('says what to change when the author typed an answer', () => {
    const result = workCourse(courseWith({ id: 'q', kind: 'keypad', input: { ...(pencils as object), answer: '216' } }))
    expect(result.worked).toBe(0)
    expect(result.problems[0]!.at).toBe('lessons[0].pages[0].input')
    expect(result.problems[0]!.message).toContain('"answer"')
  })
})
