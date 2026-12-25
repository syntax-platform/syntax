import { expect, it } from 'vitest'
import { closedType } from '../src/course-types.js'
import { closedPlan, SUBJECT_KEYS } from '../src/plan.js'

it('plans only maths and code', () => {
  expect(SUBJECT_KEYS.filter(subject => !closedPlan({ subject, topic: 'One idea' }))).toEqual(['code', 'maths'])
  expect(closedPlan({ subject: 'maths', topic: 'Logic grid puzzles' })).not.toBeNull()
})

it('is not talked round by sending another type', () => {
  for (const topic of ['The history of Rome', 'French greetings', 'Physics: forces', 'Forces and motion', "Newton's laws", 'Electric circuits', 'World War Two', 'Cells and photosynthesis',
    'Thermodynamics', 'Economics', 'Guitar chords', 'Cooking pasta', 'Chess openings', 'Physics equations', 'Chemistry equations', 'History of programming']) {
    for (const subject of ['maths', 'code'] as const) expect(closedPlan({ subject, topic }), topic).not.toBeNull()
  }
  for (const topic of ['Statistics for biology', 'Calculus of motion', 'Percentages in cooking', 'Falling with gravity in Python', 'Python for music', 'Git history', 'Logic circuits', 'Latin squares',
    "Newton's method", 'Law of sines', 'Chords and tangents', 'Drawing graphs', 'Volumes of revolution', 'Percentages', 'Functions and arguments', 'Graphs of functions', 'Recursion', 'Quadratic equations']) {
    expect(closedPlan({ subject: 'maths', topic }), topic).toBeNull()
  }
})

it('reads the subject of a whole course as people write it, and asks for one that is missing', () => {
  for (const subject of ['Math', 'maths', 'Algebra', 'Computing', 'Computer Science']) expect(closedType(subject, 'One idea'), subject).toBeNull()
  expect(closedType('Science', 'Tides')?.next).toContain('Never send this one as another type')
  expect(closedType(undefined, 'Tides')?.next).toContain('"subject"')
})
