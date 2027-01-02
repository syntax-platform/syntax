import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rulesOf } from '@syntax-platform/course/languages'
import { keyOf } from '@syntax-platform/mcp/teach'
import { setup } from './helpers.ts'

test('a workspace with a wrong solution is refused with what it gave, nothing is saved, and the mended one is', async () => {
  const t = await setup()
  const as = (await t.connect('u1', 'Claude')).tokens.access_token as string
  const { sample } = rulesOf('java')
  const { body: kept } = await t.call('POST', '/api/plans', as, {
    subject: 'coding', topic: 'Java', learner: 'has never written code', level: 'beginner', key: keyOf('coding', 'beginner'), name: 'First Java', goal: 'Write a small till that adds up a sale.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'],
    lessons: [{ name: 'Give It Back', can: 'finish a method that gives a number back', asks: 'How does a number come back?', teach: '`return` hands it to the line that called', by: 'workspace: finish a method that adds up tickets', trap: 'counting from more than 5', words: [{ word: 'return', means: 'hands a value back' }] }],
  })
  assert.ok(kept.courseId, JSON.stringify(kept))
  assert.match(kept.text, /- workspace: .*Main\.java runs/)
  const write = (solution: string) => t.call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'give-it-back', pages: [{ say: 'The till is yours to finish.', kind: 'workspace', input: { ...sample, files: [{ ...sample.files[0]!, solution }] } }] })
  // A lesson that is right comes back once for its explanation, which this test keeps as it is.
  const send = async (solution: string) => {
    const first = await write(solution)
    return /## The Second Look/.test(first.body.next ?? '') ? write(solution) : first
  }
  const right = sample.files[0]!.solution!

  const wrong = await send(right.replace('>= 5', '> 5'))
  assert.equal(wrong.status, 422)
  const problem = wrong.body.problems.find((one: { code: string }) => one.code === 'workspace-solution-fails')
  assert.ok(problem, JSON.stringify(wrong.body.problems))
  assert.match(problem.message, /tests\[1\].*15.*13/)
  const broken = await send(right.replace('int total = tickets * 3;', 'int total = tickets * 3'))
  assert.match(JSON.stringify(broken.body.problems), /workspace-solution-fails.*does not run|does not run.*workspace-solution-fails/)
  assert.deepEqual((await t.call('GET', '/api/courses', as)).body.courses, [])

  const good = await send(right)
  assert.equal(good.status, 200, JSON.stringify(good.body))
  const { body: { course } } = await t.call('GET', `/api/courses/${kept.courseId}`, as)
  assert.equal(course.lessons[0].pages[0].input.worked.on, rulesOf('java').version)
  await t.close()
})
