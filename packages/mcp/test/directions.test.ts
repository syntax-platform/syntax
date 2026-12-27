// The Markdown an AI reads: every tool has its line, every level its notes, and every skill the form other apps know.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OPEN_NAMES } from '@syntax-platform/course'
import { ACTIONS } from '@syntax-platform/course/actions'
import { SUBJECT_KEYS } from '@syntax-platform/course/plan'
import { DOES, GUIDE_NOTES, GUIDE_TOPICS, INSTRUCTIONS, LEVEL_NOTES, REFERENCES, SKILLS, SUBJECT_NOTES } from '../src/directions.ts'

it('describes every tool, level and subject, and nothing that is not one', () => {
  assert.deepEqual(Object.keys(DOES).sort(), Object.keys(ACTIONS).sort())
  assert.deepEqual(Object.keys(LEVEL_NOTES), [...LEVELS])
  assert.deepEqual(Object.keys(SUBJECT_NOTES).sort(), [...SUBJECT_KEYS, 'puzzles'].sort())
  for (const [name, text] of Object.entries({ ...DOES, ...LEVEL_NOTES, ...SUBJECT_NOTES })) assert.notEqual(text, '', name)
})

it('ships the skills in the Agent Skills format', () => {
  const names = SKILLS.map(skill => skill.name)
  assert.equal(names[0], 'making-a-course')
  for (const { name, description, text, body } of SKILLS) {
    assert.ok(text.startsWith(`---\nname: ${name}\n`), name)
    assert.match(description, /Use /, name)
    assert.ok(description.length < 1024, name)
    assert.ok(body.length < 7000, `${name} is short enough to read in the middle of a job`)
    assert.doesNotMatch(body, /\u2014/, name)
  }
  // Every pattern that chooses an order of lessons can be read.
  for (const { path, when } of REFERENCES) assert.doesNotThrow(() => new RegExp(when, 'i'), path)
})

it('hands a browser AI the subject notes through guide, including the topic file', () => {
  const code = GUIDE_TOPICS.find(one => one.topic === 'teaching-code')!
  const java = GUIDE_NOTES.find(one => one.topic === 'java')!
  const maths = GUIDE_TOPICS.find(one => one.topic === 'teaching-maths')!
  assert.match(code.text, /Until methods come, a workspace tests what the whole program/)
  assert.match(java.text, /Lesson 1 is the opening: what Java is/)
  assert.match(code.text, /A five-lesson quiz then stores a word/)
  assert.match(GUIDE_NOTES.find(one => one.topic === 'python')!.text, /Lesson 1 is the opening: what Python is/)
  assert.match(GUIDE_NOTES.find(one => one.topic === 'sql')!.text, /SQL has no write-code/)
  assert.match(GUIDE_NOTES.find(one => one.topic === 'git')!.text, /Git has no write-code/)
  assert.match(maths.text, /fractions|percent/i)
  assert.ok(GUIDE_NOTES.find(one => one.topic === 'quadratics'))
})

it('says which types of course can be made as the list of open types has them', () => {
  const says = `${OPEN_NAMES} can be made now`
  assert.ok(SKILLS[0]!.text.includes(`Only these can be made now: ${OPEN_NAMES}.`))
  assert.ok(DOES.plan_course.includes(says) && INSTRUCTIONS.includes(says))
})
