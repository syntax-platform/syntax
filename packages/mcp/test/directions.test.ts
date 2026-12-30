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

it('gives the author one shared brief and subject guidance', () => {
  assert.match(WRITING, /learner knows[\s\S]*enough evidence[\s\S]*less help/)
  assert.match(SUBJECT_WRITING.code, /source[\s\S]*what gets printed/)
  assert.match(SUBJECT_WRITING.maths, /values, units and graph labels/)
  assert.match(SUBJECT_WRITING.science, /unit and reference line/)
})

it('says which types of course can be made as the list of open types has them', () => {
  const says = `${OPEN_NAMES} can be made now`
  assert.ok(DOES.blueprint_course.includes(says) && INSTRUCTIONS.includes(says))
})
