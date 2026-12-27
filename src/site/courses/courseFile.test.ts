import { newCourse } from '@syntax-platform/course'
import { expect, it } from 'vitest'
import { siteLessonTypes } from '../course/lessonTypes'
import { readAddedCourse, readCourse } from './courseFile'

const file = (body: string) => ({ ...newCourse('a-file', 'A File'), lessons: [{ id: 'one', name: 'One', pages: [{ id: 'read', kind: 'text', input: { body } }] }] })

it('makes a passage of a long text page in a file, says so, and leaves a short one', () => {
  const long = readCourse(file('This sentence is one of a great many here. '.repeat(40)))
  expect(long.ok && [long.course.doc.lessons[0]!.pages![0]!.kind, long.course.changed]).toEqual(['passage', 'One long text is now read in short pages.'])
  const short = readCourse(file('This sentence is short.'))
  expect(short.ok && [short.course.doc.lessons[0]!.pages![0]!.kind, short.course.changed]).toEqual(['text', ''])
})

it('adds a course with a passage or a long answer', () => {
  const pages = [
    { id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'a'.repeat(121) }, { id: 'b', label: 'No.' }], answer: 'a' } },
    { id: 'p', kind: 'passage', input: { text: 'A short tale.' } },
  ]
  expect(readAddedCourse({ ...file(''), lessons: [{ id: 'one', name: 'One', pages }] }).ok).toBe(true)
})

const axis = { min: -5, max: 5 }
const line = { x: axis, y: axis, curves: [{ name: 'f', formula: 'x + 1' }] }
const gaps = { prompt: 'Finish it.', text: 'Sales ___.', answers: ['rose'] }
it.each([
  ['a drawing', { kind: 'text', before: [{ figure: { type: 'drawing', says: 'A dot.', draw: [{ type: 'point', at: [0, 0] }] } }], input: { body: 'A dot.' } }, false],
  ['a number line', { kind: 'text', before: [{ figure: { type: 'number-line', low: -5, high: 5, step: 1, marks: [{ at: 3, name: 'Rome' }] } }], input: { body: 'A line.' } }, false],
  ['words for each gap', { kind: 'fill-gaps', input: { ...gaps, instead: [['fell']] } }, false],
  ['one tray of words', { kind: 'fill-gaps', input: { ...gaps, extra: ['fell'] } }, true],
  ['a graph with no words of its own', { kind: 'text', before: [{ plot: line }], input: { body: 'A line.' } }, false],
  ['points to choose on a graph', { kind: 'choose-points', input: { prompt: 'Which points are left of 0?', x: axis, y: axis, points: [{ x: -2, y: 1, right: true }, { x: 2, y: 1 }, { x: 3, y: -1 }] } }, false],
  ['a rover to drive', { kind: 'drive-rover', input: { prompt: 'Drive the rover to the star.', roads: [[[0, 0], [1, 0], [1, 1]]], start: { at: [0, 0], faces: 'east' }, goals: [[1, 1]], code: 'forward()\n___\nforward()', answers: ['left()'] } }, false],
  ['a shape to move', { kind: 'move-shape', input: { prompt: 'Bring the shape to the dashed outline.', x: axis, y: axis, shape: [[1, 1], [1, 2], [2, 1]], moves: [{ turn: 180 }] } }, false],
  ['a circuit of gates', { kind: 'logic-gates', input: { prompt: 'What comes out?', inputs: [{ name: 'A', is: 1 }, { name: 'B', is: 0 }], gates: [{ name: 'one', is: 'AND', of: ['A', 'B'] }], outputs: [{ from: 'one', is: '?' }] } }, false],
  ['a rounded answer', { kind: 'keypad', input: { prompt: 'How tall is the pole?', sameAs: '12 \\sin(35^\\circ)', form: 'rounded', to: 1, worked: { target: ['1', '2', { box: 'sin', rows: [['3', '5']] }], shown: ['1', '2', { box: 'sin', rows: [['3', '5']] }], letters: [], pad: 'calculator', extra: ['sin'] } } }, false],
  ['a graph as it was', { kind: 'text', before: [{ plot: { ...line, prompt: 'Look at it.' } }], input: { body: 'A line.' } }, true],
  ['a workspace', { kind: 'workspace', input: siteLessonTypes.get('workspace')!.example }, false],
])('adds only what the server everyone has can save: %s', (_, page, saved) => {
  expect(readAddedCourse({ ...file(''), lessons: [{ id: 'one', name: 'One', pages: [{ id: 'q', ...page }] }] })).toMatchObject(saved ? { ok: true } : { ok: false, errors: ['This course needs a newer Syntax server to be saved.'] })
})
