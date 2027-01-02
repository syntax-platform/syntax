import { describe, expect, it } from 'vitest'
import { pageAloud, saidOf } from '../src/aloud.js'
import { checkCourse } from '../src/check.js'
import { craftProblems } from '../src/craft.js'
import { introductionInput, introductionText, introductionType, type IntroductionInput } from '../src/lesson-types/core/introduction.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { offeredOf } from '../src/offered.js'
import { saidIn } from '../src/said.js'

const types = courseLessonTypes()
const example = introductionType.example as IntroductionInput
const before = [{ plot: { x: { min: 0, max: 8 }, y: { min: 0, max: 160 }, grid: true, curves: [{ name: 'f', formula: '20x' }, { name: 'g', formula: '5x + 90' }] } }]
const page = (input: unknown = example, more = {}) => ({ id: 'i', kind: 'introduction', before, input, ...more })
const course = (...pages: unknown[]) => ({ schemaVersion: 1, kind: 'course', id: 'c', name: 'Linear Systems', lessons: [{ id: 'l', name: 'Two Lines', pages }] })

describe('the introduction of a course', () => {
  it('is read out as it stands, every word of it and nothing else', () => {
    const heard = pageAloud(page() as never).map(one => one.words.map(({ seen }) => seen).join(' ')).join(' ')
    expect(heard).toBe(introductionText(example).replace(/\s+/g, ' ').replace(/\*\*/g, ''))
    expect(pageAloud(page() as never).some(({ extra }) => extra)).toBe(false)
  })
  it('has nothing on it that only an eye can follow', () => {
    expect(introductionInput.safeParse({ ...example, what: 'The lines meet at $(6, 120)$.' }).success).toBe(true)
    for (const what of ['So:\n$y = 2x$', '- a graph\n- a table', '```python\nprint(1)\n```']) expect(introductionInput.safeParse({ ...example, what }).success).toBe(false)
  })
  it('holds its words where a reader and a search find them', () => expect(saidIn(page() as never)).toContain('linear system'))
  it('opens a course, and is told so anywhere else', () => {
    expect(checkCourse(course(page()), types)).toMatchObject({ ok: true, warnings: [] })
    const text = { id: 't', kind: 'text', input: { body: 'Read.' } }
    expect(checkCourse(course(text, page()), types).warnings.map(({ code }) => code)).toEqual(['introduction-place'])
  })
  it('is long enough to say what the subject is, and no longer than somebody listens', () => {
    const codes = (input: unknown) => craftProblems(course(page(input)) as never, types, offeredOf(types)).map(({ code }) => code)
    expect(codes(example)).not.toContain('introduction-short')
    expect(codes({ title: 'Lines', case: 'Two lines cross.', what: 'That is a point.', course: 'You find it.' })).toContain('introduction-short')
    expect(codes({ ...example, case: 'One gym costs 20 dollars a month. '.repeat(11) })).toContain('introduction-long')
  })
})

it('reads an explanation out too, and leaves a question to the learner', () => {
  const said = (kind: string, input: unknown) => pageAloud({ id: 'a', kind, input } as never).map(one => saidOf(one).replace(/\n/g, ' '))
  expect(said('text', { body: 'The slope is 2. So it goes up 2 for each step.' })).toEqual(['The slope is 2.', 'So it goes up 2 for each step.'])
  expect(said('keypad', { prompt: 'What is the slope?', sameAs: '2' })).toEqual([])
})
