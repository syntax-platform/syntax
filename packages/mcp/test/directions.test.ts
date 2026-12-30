// The Markdown an AI reads: every tool has its line, every level, subject and lesson type its notes, and every writing
// rule its examples.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OPEN_NAMES } from '@syntax-platform/course'
import { ACTIONS } from '@syntax-platform/course/actions'
import { LESSON_TYPES, SUBJECT_KEYS } from '@syntax-platform/course/plan'
import { BLUEPRINT, DOES, INSTRUCTIONS, LEVEL_NOTES, REFERENCES, SUBJECT_NOTES, SUBJECT_WRITING, TYPES, WRITING } from '../src/directions.ts'

it('describes every tool, level, subject and lesson type, and nothing that is not one', () => {
  assert.deepEqual(Object.keys(DOES).sort(), Object.keys(ACTIONS).sort())
  assert.deepEqual(Object.keys(LEVEL_NOTES), [...LEVELS])
  assert.deepEqual(Object.keys(SUBJECT_NOTES).sort(), [...SUBJECT_KEYS, 'puzzles'].sort())
  assert.deepEqual(Object.keys(TYPES), [...LESSON_TYPES])
  for (const [name, text] of Object.entries({ ...DOES, ...LEVEL_NOTES, ...SUBJECT_NOTES, ...TYPES })) assert.notEqual(text, '', name)
  assert.doesNotMatch(BLUEPRINT, /<!--/)
  // Every pattern that chooses an order of lessons can be read.
  for (const { path, when } of REFERENCES) assert.doesNotThrow(() => new RegExp(when, 'i'), path)
})

it('gives every writing rule a reason and an example in each of the three subjects', () => {
  assert.ok(WRITING.length >= 5)
  for (const { rule, why, examples } of WRITING) {
    assert.ok(why.length > 20, rule)
    for (const subject of ['code', 'maths', 'science']) assert.ok(examples[subject], `${rule}: ${subject}`)
    assert.doesNotMatch(why, /\u2014/, rule)
  }
})

it('gives the subject layer of the writing a reason and a weak and a strong line for every correction', () => {
  for (const subject of ['code', 'maths', 'science'] as const) {
    const lines = SUBJECT_WRITING[subject]!.split('\n').filter(line => line.startsWith('- '))
    assert.ok(lines.length >= 3, subject)
    for (const line of lines) assert.match(line, /^- \*\*.+\.\*\* .+ Weak: .+ Strong: /, line.slice(0, 80))
  }
})

it('says which types of course can be made as the list of open types has them', () => {
  const says = `${OPEN_NAMES} can be made now`
  assert.ok(DOES.blueprint_course.includes(says) && INSTRUCTIONS.includes(says))
})
