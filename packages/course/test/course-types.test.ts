import { expect, it } from 'vitest'
import { closedType, mentions, openSubject, subjectKey, type OpenSubject } from '../src/course-types.js'
import { closedPlan } from '../src/plan.js'

const open: OpenSubject[] = [
  { key: 'coding', name: 'Coding' }, { key: 'maths', name: 'Math' },
  { key: 'science', name: 'Science', only: [{ said: 'optics', words: ['optics', 'light', 'ray diagram'] }] },
]

it('plans the subjects that are open, and no clue puzzles', () => {
  expect(['coding', 'maths', 'science', 'history', 'other'].filter(subject => !closedPlan({ subject, topic: 'One idea' }, open))).toEqual(['coding', 'maths'])
  expect(closedPlan({ subject: 'history', topic: 'The Moon landing' }, [...open, { key: 'history', name: 'History' }])).toBeNull()
  expect(closedPlan({ subject: 'maths', topic: 'Logic grid puzzles' }, open)).not.toBeNull()
})

it('keeps a subject to the topics it is open for, and names them', () => {
  for (const topic of ['Optics', 'How light bends', 'Ray diagrams of a lens']) expect(closedPlan({ subject: 'science', topic }, open), topic).toBeNull()
  for (const topic of ['Lightning', 'Electric circuits']) expect(closedPlan({ subject: 'science', topic }, open)?.error, topic).toContain('Science (only optics)')
})

it('is not talked round by sending another subject', () => {
  for (const topic of ['The history of Rome', 'French greetings', 'Physics: forces', 'Forces and motion', "Newton's laws", 'Electric circuits', 'World War Two', 'Cells and photosynthesis',
    'Thermodynamics', 'Economics', 'Guitar chords', 'Cooking pasta', 'Chess openings', 'Physics equations', 'Chemistry equations', 'History of programming', 'The art of drawing', 'Drawing faces', 'English grammar', 'Learn English']) {
    for (const subject of ['maths', 'coding']) expect(closedPlan({ subject, topic }, open), topic).not.toBeNull()
  }
  for (const topic of ['Statistics for biology', 'Calculus of motion', 'Percentages in cooking', 'Falling with gravity in Python', 'Python for music', 'Git history', 'Logic circuits', 'Latin squares',
    "Newton's method", 'Law of sines', 'Chords and tangents', 'Drawing graphs', 'Solving linear systems algebraically (finding where two lines cross without drawing them)', 'Finding angles by drawing a diagram',
    'Turning English sentences into equations', 'From plain English to algebra', 'Volumes of revolution', 'Percentages', 'Functions and arguments', 'Graphs of functions', 'Recursion', 'Quadratic equations']) {
    expect(closedPlan({ subject: 'maths', topic }, open), topic).toBeNull()
  }
})

it('reads the subject of a whole course as people write it, and asks for one that is missing', () => {
  for (const subject of ['Math', 'maths', 'Algebra', 'Computing', 'Computer Science']) expect(closedType(subject, 'One idea', open), subject).toBeNull()
  expect(closedType('Geography', 'Tides', open)?.next).toContain('Do not call plan_course for this again')
  expect(closedType(undefined, 'Tides', open)?.next).toContain('"subject"')
})

it('knows a subject by the names people and older plans give it', () => {
  expect(['Math', 'algebra', 'code', 'Computing', 'Python', 'Film History'].map(subject => subjectKey(subject, open))).toEqual(['maths', 'maths', 'coding', 'coding', 'coding', 'film-history'])
})

it('finds a word whole, also with an s, and never inside another', () => {
  expect([mentions('Two lenses', ['lens']), mentions('Lightning', ['light']), mentions('World War Two', ['world war two']), mentions('C++ loops', ['c++'])]).toEqual([true, false, true, true])
})

it('opens a subject for the topics of the one list, each with its other words', () => {
  const science = openSubject('science')
  expect(science.only?.map(({ said }) => said)).toEqual(['biology', 'chemistry', 'optics', 'SNC2D'])
  for (const topic of ['Mitosis', 'Balancing equations', 'How a lens works', 'Grade 10 science']) expect(closedPlan({ subject: 'science', topic }, [science]), topic).toBeNull()
  expect(closedPlan({ subject: 'science', topic: 'The planets' }, [science])).not.toBeNull()
  expect(openSubject('maths').only).toBeUndefined()
})
