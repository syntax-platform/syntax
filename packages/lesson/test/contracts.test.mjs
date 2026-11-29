import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import {
  CHECK_POLICY, LESSON_POLICY, blockRole, blockView, correct, defineBlock, defineCourse, defineLesson,
  invalid, lesson, page, partial, problem, unit, wrong,
} from '../src/index.ts'

const dial = defineBlock({
  id: 'number-dial',
  title: 'Number dial',
  description: 'Turn the dial to the target.',
  props: z.object({ target: z.number().int() }).strict(),
  state: z.object({ value: z.number().int() }),
  initial: () => ({ value: 0 }),
  solution: p => ({ value: p.target }),
  grade: (p, s) => (s.value === p.target ? correct() : wrong('Not yet.')),
  examples: [{ name: 'basic', props: { target: 3 }, wrong: [{ state: { value: 1 }, feedback: 'Not yet.' }] }],
})

test('defineBlock returns the content factory carrying its definition', () => {
  assert.deepEqual(dial({ target: 3 }), { block: 'number-dial', v: 1, props: { target: 3 } })
  assert.deepEqual(dial({ target: 3 }, { id: 'main' }).id, 'main')
  assert.equal(dial.definition.title, 'Number dial')
  assert.equal(defineBlock({ ...dial.definition, version: 2 })({ target: 1 }).v, 2)
})

test('the block role is inferred from which fields exist', () => {
  assert.equal(blockRole(dial.definition), 'answer')
  assert.equal(blockRole({ state: z.object({}) }), 'figure')
  assert.equal(blockRole({}), 'content')
})

test('grade helpers build the grade union', () => {
  assert.deepEqual(correct(), { kind: 'scored', correct: true, score: 1 })
  assert.deepEqual(wrong('Count again.', { 'choice:b': 'incorrect' }), { kind: 'scored', correct: false, score: 0, feedback: 'Count again.', marks: { 'choice:b': 'incorrect' } })
  assert.deepEqual(partial(1.7), { kind: 'scored', correct: false, score: 1 })
  assert.deepEqual(invalid('Type a number.'), { kind: 'invalid', message: 'Type a number.' })
})

test('blockView attaches a view without changing the definition', () => {
  const View = () => null
  const registered = blockView(dial, View)
  assert.equal(registered.definition, dial.definition)
  assert.equal(registered.View, View)
})

test('builders fill defaults and keep the outline as plain data', () => {
  const outline = defineCourse({ units: [unit({ id: 'start', title: 'Getting started', lessons: [lesson({ id: 'welcome', title: 'Welcome' })] })] })
  assert.deepEqual(outline, { units: [{ id: 'start', title: 'Getting started', lessons: [{ id: 'welcome', title: 'Welcome', kind: 'lesson' }] }] })
  const body = defineLesson({
    pages: [
      page({ id: 'intro', blocks: [] }),
      problem({ id: 'q1', prompt: 'Turn to 3.', answer: dial({ target: 3 }), explanation: 'Three turns.' }),
    ],
  })
  assert.deepEqual(body.checks, [])
  assert.equal(body.pages[1].kind, 'problem')
  assert.deepEqual(JSON.parse(JSON.stringify(body)), body, 'lessons survive a JSON round trip')
})

test('the default attempt policies match the original player', () => {
  assert.equal(LESSON_POLICY.maxAttempts, 3)
  assert.equal(LESSON_POLICY.explanationAfterAttempts, 2)
  assert.equal(CHECK_POLICY.maxAttempts, 1)
})
