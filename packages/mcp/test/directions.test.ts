// The Markdown an AI reads: every tool has its line, every level, subject and lesson type its notes, and every writing
// rule its examples.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OPEN_NAMES } from '@syntax-platform/course'
import { ACTIONS } from '@syntax-platform/course/actions'
import { LESSON_TYPES, SUBJECT_KEYS } from '@syntax-platform/course/plan'
import { BLUEPRINT, DOES, INSTRUCTIONS, LEVEL_NOTES, REFERENCES, SUBJECT_NOTES, SUBJECT_WRITING, TYPES, WRITING } from '../src/directions.ts'
import { orderFor } from '../src/teach.ts'

it('describes every tool, level, subject and lesson type, and nothing that is not one', () => {
  assert.deepEqual(Object.keys(DOES).sort(), Object.keys(ACTIONS).sort())
  assert.deepEqual(Object.keys(LEVEL_NOTES), [...LEVELS])
  assert.deepEqual(Object.keys(SUBJECT_NOTES).sort(), [...SUBJECT_KEYS, 'puzzles'].sort())
  assert.deepEqual(Object.keys(TYPES), [...LESSON_TYPES])
  for (const [name, text] of Object.entries({ ...DOES, ...LEVEL_NOTES, ...SUBJECT_NOTES, ...TYPES })) assert.notEqual(text, '', name)
  assert.doesNotMatch(BLUEPRINT, /<!--/)
  // Every topic is an ordinary phrase the author can read and edit.
  for (const { path, topics, exclude } of REFERENCES) {
    for (const phrase of [...topics, ...exclude]) assert.doesNotMatch(phrase, /[\\^$*+?()[\]]/, path)
  }
})

it('matches complete topic phrases and prefers the most specific phrase', () => {
  assert.match(orderFor('code', 'Java programming')!, /integer quotient/)
  assert.match(orderFor('code', 'JavaScript events')!, /event handler/)
  assert.match(orderFor('code', 'Java Script events')!, /event handler/)
  assert.match(orderFor('maths', 'Solve for x')!, /both sides equal/)
  assert.match(orderFor('maths', 'Linear systems')!, /second condition/)
  assert.match(orderFor('maths', 'System of linear equations')!, /second condition/)
  assert.match(orderFor('maths', 'MPM2D unit 1')!, /second condition/)
  assert.match(orderFor('maths', 'Quadratic equations')!, /Connect a zero/)
  assert.match(orderFor('science', 'Electric circuits')!, /Close the Loop/)
  assert.match(orderFor('science', 'Forces and motion')!, /force|velocity/i)
})

it('routes each listed phrase to the notes that list it', () => {
  for (const { path, subject, topics, text } of REFERENCES) {
    for (const phrase of topics) {
      assert.equal(orderFor(subject as Parameters<typeof orderFor>[0], phrase), text, `${path}: ${phrase}`)
    }
  }
})

it('gives the author one shared brief and subject guidance', () => {
  assert.match(WRITING, /Start from what the learner knows/)
  assert.match(WRITING, /example, result or diagram that proves it/)
  assert.match(WRITING, /fresh case with less help/)
  assert.match(WRITING, /Source punctuation is not printed text/)
  assert.match(SUBJECT_WRITING.code, /source[\s\S]*what gets printed/)
  assert.match(SUBJECT_WRITING.code, /argument expression[\s\S]*matching parameter[\s\S]*value passed between them/)
  assert.match(SUBJECT_WRITING.maths, /values, units and graph labels/)
  assert.match(SUBJECT_WRITING.science, /unit and reference line/)
})

it('says which types of course can be made as the list of open types has them', () => {
  const says = `${OPEN_NAMES} can be made now`
  assert.ok(DOES.blueprint_course.includes(says) && INSTRUCTIONS.includes(says))
})
