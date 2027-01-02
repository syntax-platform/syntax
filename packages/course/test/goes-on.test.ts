import { describe, expect, it } from 'vitest'
import { asWritten, wentOn } from '../src/goes-on.js'
import { mendPages } from '../src/plan.js'
import { workCourse } from '../src/work/index.js'

const pagesOf = (pages: unknown[]) => {
  const went = wentOn(pages)
  if ('fix' in went) throw new Error(went.fix)
  return went.pages as any[]
}
const saving = { kind: 'run-code', input: { prompt: 'Fill the hole.', language: 'python', code: 'savings = 50\nsavings = savings + ___\nprint(savings)', holes: [{ answer: '15', others: [{ put: '50', say: 'That adds 50 again.' }] }] } }

describe('a page that goes on with a program', () => {
  it('has the program before it with the right answer in it, and then the new line', () => {
    const [, next] = pagesOf([saving, { kind: 'run-code', goesOn: true, add: 'print(savings * 2)', input: { prompt: 'What does it print now?' } }])
    expect(next).toEqual({ kind: 'run-code', input: { prompt: 'What does it print now?', language: 'python', code: 'savings = 50\nsavings = savings + 15\nprint(savings)\nprint(savings * 2)' } })
  })

  it('changes a line where it stands, and the page after it goes on with that', () => {
    const [, second, third] = pagesOf([
      saving,
      { kind: 'run-code', goesOn: true, change: [{ line: 2, to: 'for week in range(___):\n    savings = savings + 15' }], input: { prompt: 'Save for 4 weeks.', holes: [{ answer: '4', others: [{ put: '5', say: 'That is one week too many.' }] }] } },
      { kind: 'choose-one', goesOn: true, before: [{ text: 'You have saved for 4 weeks.' }], input: { prompt: 'Which line runs 4 times?', choices: [] } },
    ])
    expect(second.input.code).toBe('savings = 50\nfor week in range(___):\n    savings = savings + 15\nprint(savings)')
    expect(third.before).toEqual([{ text: 'You have saved for 4 weeks.' }, { figure: { type: 'program', language: 'python', code: 'savings = 50\nfor week in range(4):\n    savings = savings + 15\nprint(savings)' } }])
    expect(third).not.toHaveProperty('goesOn')
  })

  it('goes on with what was to be written, and all that stood round it', () => {
    const [, next] = pagesOf([{ kind: 'write-code', input: { language: 'python', above: 'age = 15', solution: 'next_year = age + 1', below: 'print(next_year)' } }, { kind: 'text', goesOn: true, input: { body: 'You wrote it.' } }])
    expect(next.before[0].figure.code).toBe('age = 15\nnext_year = age + 1\nprint(next_year)')
  })

  it('keeps a program of its own, and takes the marks from inside "input" too', () => {
    const [, own, inside] = pagesOf([saving, { kind: 'run-code', goesOn: true, input: { code: 'print(1)' } }, { kind: 'run-code', input: { goesOn: true, add: 'print(2)', prompt: 'And now?' } }])
    expect(own).toEqual({ kind: 'run-code', input: { code: 'print(1)' } })
    expect(inside.input).toEqual({ prompt: 'And now?', language: 'python', code: 'print(1)\nprint(2)' })
  })

  it('says what is wrong, with the lines there are', () => {
    expect(wentOn([{ kind: 'run-code', goesOn: true, input: {} }])).toMatchObject({ at: 0, fix: expect.stringContaining('no page before it') })
    expect(wentOn([{ kind: 'text', input: { body: 'Hello.' } }, { kind: 'run-code', goesOn: true, input: {} }])).toMatchObject({ at: 1, fix: expect.stringContaining('no program or graph') })
    expect(wentOn([saving, { kind: 'run-code', goesOn: true, change: { line: 9, to: 'x' }, input: {} }])).toMatchObject({ at: 1, fix: expect.stringContaining('lines 1 to 3') })
    expect(wentOn([saving, { kind: 'plot', goesOn: true, input: {} }])).toMatchObject({ at: 1, fix: expect.stringContaining('no graph') })
  })
})

describe('a page that goes on with a graph', () => {
  const line = { kind: 'plot', input: {
    prompt: 'Make the line go through (2, 5).', x: { min: 0, max: 6 }, y: { min: 0, max: 10 },
    curves: [{ formula: 'm*x + 1' }], sliders: [{ name: 'm', label: 'Slope', min: 0, max: 4, step: 1, start: 0 }],
    points: [{ name: 'A', x: 1, y: 1, drag: 'y', step: 1 }],
    goal: { say: 'It goes through (2, 5).', all: [{ value: 'f(2)', equals: 5 }, { value: 'A.y', equals: 3 }] },
  } }

  it('has the line where its question left it, and nothing of it moves', () => {
    const [, next] = pagesOf([line, { kind: 'keypad', goesOn: true, add: { points: [{ name: 'B', x: 4, y: 9, drag: 'none' }] }, input: { prompt: 'How high is the line at x = 4?', sameAs: '9' } }])
    const { plot } = next.before[0]
    expect(plot.curves).toEqual([{ name: 'f', formula: '(2)*x + 1' }])
    expect(plot.points).toMatchObject([{ name: 'A', x: 1, y: 3, drag: 'none' }, { name: 'B', x: 4, y: 9 }])
    expect(plot).not.toHaveProperty('sliders')
    expect(plot).not.toHaveProperty('goal')
  })

  it('puts a new line to move beside the old one', () => {
    const [, next] = pagesOf([line, { kind: 'plot', goesOn: true, input: { prompt: 'Now make a steeper one.', curves: [{ formula: 'k*x' }], sliders: [{ name: 'k', label: 'Slope', min: 0, max: 5, step: 1, start: 1 }], goal: { say: 'It is steeper.', all: [{ value: 'g(1)', equals: 4 }] } } }])
    expect(next.input.curves).toEqual([{ name: 'f', formula: '(2)*x + 1' }, { formula: 'k*x', name: 'g' }])
    expect(next.input).toMatchObject({ prompt: 'Now make a steeper one.', x: { min: 0, max: 6 }, sliders: [{ name: 'k' }] })
  })
})

it('follows when the page before it is mended in a draft', () => {
  const sent = [saving, { kind: 'run-code', goesOn: true, add: 'print("Done")', input: { prompt: 'What does it print now?' } }]
  const draft = { pages: pagesOf(sent).map((page, n) => asWritten({ id: `p${n}`, ...page }, sent[n])), words: [] }
  expect(draft.pages[1]).toEqual({ id: 'p1', ...sent[1] })
  const mended = mendPages(draft, [{ at: 0, input: { code: 'savings = 80\nsavings = savings + ___\nprint(savings)' } }])
  if ('fix' in mended) throw new Error(mended.fix)
  expect(pagesOf(mended.pages)[1].input.code).toBe('savings = 80\nsavings = savings + 15\nprint(savings)\nprint("Done")')
})

it('is written out in a course file, and a page that cannot go on is named', () => {
  const course = (pages: unknown[]) => workCourse({ lessons: [{ pages }] })
  const made = course([saving, { kind: 'run-code', goesOn: true, change: { line: 3, to: 'print(savings * 2)' }, input: { prompt: 'What does it print now?' } }])
  expect(made.problems).toEqual([])
  expect((made.course as any).lessons[0].pages[1].input.worked.prints).toBe('130')
  expect(course([{ kind: 'run-code', goesOn: true, input: {} }]).problems[0]).toMatchObject({ at: 'lessons[0].pages[0].goesOn', code: 'goes-on-nothing' })
})
