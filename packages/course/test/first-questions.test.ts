import { describe, expect, it } from 'vitest'
import { answerSaid, LENGTH, lengthProblems, LENGTHS } from '../src/first-questions.js'
import { checkPlan, PLAN_LESSONS, type PlanInput } from '../src/plan.js'

const plan = (length: PlanInput['length'], lessons: number, units?: string[], more: Partial<PlanInput> = {}): PlanInput => ({
  subject: 'code', topic: 'Java', learner: 'never wrote code', name: 'Make Java Decide', goal: 'Write small programs that decide and repeat.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], length, units, ...more,
  lessons: Array.from({ length: lessons }, (_, n) => ({ name: `Step ${n}`, can: 'print a message', asks: 'Where did the quotes go?', teach: 'println shows text', words: [], trap: 'forgetting the quotes' })),
})
const parts = (n: number) => Array.from({ length: n }, (_, one) => `Part ${one + 2}`)
const wrong = (input: PlanInput, taken: { id: string; name: string }[] = []) => { const done = checkPlan(input, taken); return done.ok ? [] : done.problems.map(({ at, fix }) => `${at}: ${fix}`) }

describe('the length of a course', () => {
  it('grows at every step, in lessons and in minutes, and never past what one plan holds', () => {
    const sizes = LENGTHS.map(length => LENGTH[length].parts * LENGTH[length].lessons[1])
    expect(sizes).toEqual([...new Set(sizes)].sort((a, b) => a - b))
    for (const length of LENGTHS) {
      const { minutes, parts: all, lessons: [least, most] } = LENGTH[length]
      expect(most).toBeLessThanOrEqual(PLAN_LESSONS)
      expect(minutes / (all * (least + most) / 2)).toBeGreaterThan(3)
      expect(minutes / (all * (least + most) / 2)).toBeLessThan(5)
    }
  })

  it('takes a plan of the right size at every length, and keeps the length', () => {
    for (const length of LENGTHS) {
      const { parts: all, lessons } = LENGTH[length]
      for (const count of lessons) {
        const done = checkPlan(plan(length, count, all > 1 ? parts(all - 1) : undefined))
        expect(done.ok && done.plan.length).toBe(length)
      }
    }
  })

  it('refuses another size and says exactly what to change', () => {
    expect(wrong(plan('short', 5))).toEqual([expect.stringMatching(/^lessons: Take out 3: .*"later"/)])
    expect(wrong(plan('medium', 2))).toEqual([expect.stringMatching(/^lessons: Add 1, each with an idea/)])
    expect(wrong(plan('medium', 4, parts(1)))).toEqual([expect.stringMatching(/^units: Leave "units" out/)])
    expect(wrong(plan('extreme', 8))).toEqual([expect.stringMatching(/^lessons: Take out 3: move/), 'units: Name exactly 3 in "units", in teaching order.'])
  })

  it('holds a later part to its lessons, and leaves lessons added to a finished course alone', () => {
    const made = [{ id: 'one', name: 'One' }]
    expect(wrong(plan('long', 1, [], { unit: 'Part 2' }), made)).toEqual([expect.stringMatching(/^lessons: Add 2/)])
    expect(wrong(plan('long', 3, [], { unit: 'Part 2' }), made)).toEqual([])
    expect(wrong(plan('long', 1), made)).toEqual([])
    expect(lengthProblems('long', 3, ['Part 2'])).toEqual([])
  })
})

it('puts the answer in the words of the person', () => {
  expect(answerSaid({ topic: 'Java', experience: 'some', length: 'medium' })).toBe('I know Java a little. Medium, about 15 minutes.')
  expect(answerSaid({ topic: 'Java', length: 'medium' })).toBe('Just start. Medium, about 15 minutes.')
  expect(answerSaid({ topic: 'Java', experience: 'new', length: 'extreme' })).toBe('I am new to Java. Extreme, about 60 minutes. I am sure.')
})
