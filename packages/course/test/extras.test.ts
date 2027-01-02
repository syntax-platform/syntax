import { describe, expect, it } from 'vitest'
import { pageAloud, saidOf } from '../src/aloud.js'
import { applyOps, checkCourse, extrasInOps, extrasMended, newCourse, type ExtraDoc, type PageDoc } from '../src/index.js'
import { pointsTo } from '../src/extras.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { tidyPages } from '../src/plan.js'

const types = courseLessonTypes()
const spoken = (page: PageDoc) => pageAloud(page).map(one => [saidOf(one).replace(/\n/g, ' '), one.extra ? 'extra' : 'page'])
const told = (aloud?: ExtraDoc[]): PageDoc => ({
  id: 'balance', kind: 'text', ...(aloud ? { aloud } : {}),
  input: { title: 'Keep It Level', body: 'You want $x$ alone. Take 3 from both sides.\n\n$3x + 3 = 12$\n$3x = 9$\n\nNow share both sides by 3.' },
})
const graph: PageDoc = { id: 'line', kind: 'plot', input: { prompt: 'Move the line through (2, 3).', x: { min: -5, max: 5 }, y: { min: -5, max: 5 }, curves: [], why: 'It goes there.' } }
const code: PageDoc = {
  id: 'loop', kind: 'choose-one', before: [{ figure: { type: 'code', language: 'python', code: 'total = 0\nfor n in [2, 3]:\n    total += n\nprint(total)' } }],
  input: { prompt: 'What does `print(total)` show?', choices: [{ id: 'a', label: '5' }, { id: 'b', label: '3' }], answer: 'a', why: 'It adds both.' },
}

describe('what is only said', () => {
  it('comes after the sentence it names, marked, and after the page when it names none', () => {
    expect(spoken(told([{ say: 'That is the whole trick.' }, { after: 'Take 3 from both sides.', say: 'Picture a scale. It stays level.', point: '3x + 3 = 12', board: '12 - 3 = 9' }]))).toEqual([
      ['You want x alone.', 'page'], ['Take 3 from both sides.', 'page'], ['Picture a scale.', 'extra'], ['It stays level.', 'extra'],
      ['3 x plus 3 equals 12', 'page'], ['3 x equals 9', 'page'], ['Now share both sides by 3.', 'page'], ['That is the whole trick.', 'extra'],
    ])
    expect(pageAloud(told([{ after: 'Take 3 from both sides.', say: 'Look.', point: '3x + 3 = 12', board: '12 - 3 = 9' }]))[2]).toMatchObject({ extra: true, point: '3x + 3 = 12', board: '12 - 3 = 9' })
  })
  it('finds its place by part of a sentence, over two of them, by a sum, and when a word was mended since', () => {
    const at = (after: string) => pageAloud(told([{ after, say: 'Here.' }])).findIndex(one => one.extra)
    expect([at('both sides.'), at('alone. Take 3'), at('3x+3=12'), at('Keep It Level'), at('Take 3 from both the sides.')]).toEqual([2, 2, 3, 0, 2])
    expect(at('Take 4 from both sides.')).toBe(-1)
  })
  it('waits longer before a question and between ideas, and not after the last', () => {
    const rests = pageAloud({ id: 'q', kind: 'text', input: { body: 'One is here. Two is there.\n\nIt goes on. Which is more?' } }).map(({ rest }) => rest)
    expect(rests[0]!).toBeLessThan(rests[1]!)
    expect(rests[1]!).toBeLessThan(rests[2]!)
    expect(rests[3]).toBe(0)
  })
  it('opens a course that has none as before', () => {
    expect(spoken(told()).every(([, from]) => from === 'page')).toBe(true)
  })
})

describe('what it points at', () => {
  it('is found in words, code, a line, a place and a picture', () => {
    expect(pointsTo(told(), '“3x + 3 = 12” ')).toEqual({ on: 'words', words: '3x + 3 = 12' })
    expect(pointsTo(code, 'line 3')).toEqual({ on: 'line', line: 3, code: '    total += n' })
    expect(pointsTo(code, '`total+=n`')).toEqual({ on: 'code', code: 'total+=n' })
    expect(pointsTo(graph, '(2, 5)')).toEqual({ on: 'place', x: 2, y: 5 })
    expect(pointsTo(graph, 'the graph')).toEqual({ on: 'graph' })
    expect(pointsTo(told(), 'graph')).toBeNull()
    expect(pointsTo(code, 'line 9')).toBeNull()
    expect(pointsTo(graph, '(2, 50)')).toBeNull()
  })
})

describe('what an AI sends', () => {
  it('is mended where it has one meaning', () => {
    const { page, notes } = extrasMended({ ...told(), aloud: { text: ' Look here. ', after: '"take 3 from both sides"', board: '$12 - 3 = 9$', why: 1 } })
    expect(page.aloud).toEqual([{ after: '"take 3 from both sides"', say: 'Look here.', board: '12 - 3 = 9' }])
    expect(notes).toEqual([])
    expect(tidyPages([{ kind: 'text', body: 'Hi there.', aloud: [{ say: 'Yes.' }] }])).toMatchObject([{ input: { body: 'Hi there.' }, aloud: [{ say: 'Yes.' }] }])
    expect(tidyPages([{ kind: 'text', input: { body: 'Hi there.', aloud: [{ say: 'Yes.' }] } }])).toMatchObject([{ input: { body: 'Hi there.' }, aloud: [{ say: 'Yes.' }] }])
  })
  it('is left out where it has none, and says what stands there', () => {
    const { page, notes } = extrasMended({ ...told(), aloud: [{ say: 'A.', after: 'Take 4 from every side.' }, { say: 'Look.', point: '4x + 3 = 12' }, { say: '' }] })
    expect(page.aloud).toEqual([{ say: 'Look.' }])
    expect(notes).toHaveLength(3)
    expect(notes.find(note => note.includes('[1].point'))).toMatch(/not on this page/)
  })
  it('never tells the answer', () => {
    expect(extrasMended({ ...code, aloud: [{ say: 'So it shows 5.' }, { say: 'Add them one by one.' }] }).page.aloud).toEqual([{ say: 'Add them one by one.' }])
  })
  it('is kept whole by an edit and its undo, and fitted when the words of the page change', () => {
    const course = { ...newCourse('scales', 'Scales'), lessons: [{ id: 'one', name: 'One', pages: [told([{ after: 'Take 3 from both sides.', say: 'Look.' }])] }] }
    const set = (args: object) => [{ op: 'page.set', args: { lessonId: 'one', pageId: 'balance', ...args } }]
    const done = applyOps(course, set({ aloud: [{ say: 'Other.' }] }), types)
    if (!done.ok) throw new Error(done.fix)
    expect(done.course.lessons[0]!.pages[0]!.aloud).toEqual([{ say: 'Other.' }])
    expect(applyOps(done.course, [done.undo], types)).toMatchObject({ ok: true, course })
    expect(extrasInOps(course, set({ input: { body: 'Nothing is the same.' } }))).toMatchObject({ calls: [{ args: { aloud: null } }], notes: [expect.stringMatching(/^balance: aloud\[0\] was left out/)] })
    expect(extrasInOps(course, set({ task: 'Read' })).notes).toEqual([])
    expect(extrasInOps(course, 'nothing')).toEqual({ calls: 'nothing', notes: [] })
  })
  it('a saved course opens whatever its extras name, with a warning at the place', () => {
    const course = { ...newCourse('scales', 'Scales'), lessons: [{ id: 'one', name: 'One', pages: [told([{ after: 'Gone.', say: 'Look.', point: 'graph' }])] }] }
    const checked = checkCourse(course, types)
    expect(checked.ok).toBe(true)
    expect(checked.warnings.map(({ at, code }) => [at, code])).toEqual([['lessons[0].pages[0].aloud[0].after', 'aloud-after'], ['lessons[0].pages[0].aloud[0].point', 'aloud-point']])
    expect(spoken(course.lessons[0]!.pages[0]!).some(([, from]) => from === 'extra')).toBe(false)
  })
})
