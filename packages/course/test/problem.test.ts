import { describe, expect, it } from 'vitest'
import { LessonEngine, repliesOf, type PageDoc } from '../src/index.js'
import { briefWorkingOf, courseKinds, foundLatex, graphOf, inksOf, usesOf, workedOf, workingOf, type ProblemAnswer, type ProblemInput } from '../src/parts/index.js'
import { GraphShown } from '../src/figures/graph.js'
import { factOf } from '../src/solving/facts.js'
import { num } from '../src/solving/find.js'

const kinds = courseKinds(), kind = kinds.get('problem')!, q = kind.question!
const read = (raw: unknown) => kind.input.parse(raw) as ProblemInput
const refused = (raw: unknown) => kind.input.safeParse(raw).error?.issues.map(issue => issue.message).join(' ') ?? ''
const median = kind.example as ProblemInput
const distance = {
  prompt: 'Find the shortest distance from P(5, 0) to y = 2x + 1.', stage: 'guided', points: { P: [5, 0] }, lines: { l: 'y = 2x + 1' },
  plan: [{ do: 'Flip and negate the slope', perpendicular: 'l' }, { do: 'Write the line through P', as: 'n', line: { through: 'P', slope: 'mp' } },
    { do: 'Find where the two lines meet', as: 'Q', meet: ['l', 'n'] }, { do: 'Find the length of PQ', length: 'PQ', to: 1 }],
}
const rhombus = {
  prompt: 'Show that the diagonals of A(5, 3), B(0, 3), C(-3, -1), D(2, -1) cut each other in half at 90°.', stage: 'try',
  points: { A: [5, 3], B: [0, 3], C: [-3, -1], D: [2, -1] },
  plan: [{ do: 'Find the midpoint M of AC', as: 'M', midpoint: 'AC', asked: true }, { do: 'Find the slope of each diagonal', slope: ['AC', 'BD'], asked: true },
    { do: 'Say what that proves', choose: [{ say: 'They cut each other in half', if: 'M halfway AC and M halfway BD' }, { say: 'They are the same length', if: 'AC equals BD' }, { say: 'They cross at 90°', if: 'AC perpendicular BD' }] }],
}
const results = (raw: unknown) => { const page = read(raw), { solved } = workedOf(page); return solved.map(one => foundLatex(one)) }

const start = (input: unknown) => new LessonEngine([{ id: 'p', kind: 'problem', input } as PageDoc], kinds)
function answer(engine: LessonEngine, text: string) {
  text.split(';').forEach((part, i) => engine.send({ type: 'act', call: { action: 'write', text: part.trim(), box: i ? 'second' : 'first' } }))
  return engine.send({ type: 'check' })
}

describe('a plan is worked out exactly', () => {
  it('finds a median, a shortest distance and an upright line', () => {
    expect(results(median)).toEqual(['M(-1, 3)', 'm = -1', 'y = -x+2'])
    expect(results(distance)).toEqual(['m_{\\perp} = -\\frac{1}{2}', 'y = -\\frac{1}{2}x+\\frac{5}{2}', 'Q(0.6, 2.2)', 'd \\approx 4.9'])
    expect(results({ prompt: 'The median from K here.', stage: 'try', points: { K: [2, 2], L: [0, -2], M: [4, 0] }, plan: [
      { do: 'Find the middle of LM', as: 'P', midpoint: 'LM' }, { do: 'Find the slope', slope: 'KP' }, { do: 'Write the line', line: { through: 'K', slope: 'm' } }] }))
      .toEqual(['P(2, -1)', 'm\\ \\text{undefined}', 'x = 2'])
  })

  it('writes the working as a teacher does', () => {
    const { solved, known } = workedOf(read(distance))
    expect(workingOf(solved[1]!, known)).toEqual(['0 = -\\frac{1}{2}(5) + b', 'b = \\frac{5}{2}'])
    expect(workingOf(solved[2]!, known)).toEqual(['2x + 1 = -0.5x + 2.5', '2.5x = 1.5 \\ \\rightarrow\\ x = 0.6', 'y = 2(0.6) + 1 = 2.2'])
  })

  it('writes a formula of the author with no more brackets than it needs', () => {
    const sum = (value: string) => { const page = read({ ...rhombus, stage: 'worked', plan: [{ do: 'Work it out', value }] }), { solved, known } = workedOf(page); return [workingOf(solved[0]!, known)[0], foundLatex(solved[0]!)] }
    expect(sum('(A.x + B.x + C.x) / 3')).toEqual(['n = \\frac{5+0+(-3)}{3}', 'n = \\frac{2}{3}'])
    expect(sum('2 * (A.y - C.y) - C.x')).toEqual(['n = 2\\times (3-(-1))-(-3)', 'n = 11'])
    expect(sum('sqrt(C.x ^ 2 + 4 ^ 2)')).toEqual(['n = \\sqrt{(-3)^{2}+4^{2}}', 'n = 5'])
  })

  it('has a shorter working, which says the result once and last', () => {
    const { solved, known } = workedOf(read(distance))
    expect(solved.map(one => briefWorkingOf(one, known).at(-1))).toEqual(['m = 2 \\ \\rightarrow\\ m_{\\perp} = -\\frac{1}{2}', 'y = -\\frac{1}{2}x+\\frac{5}{2}', 'y = 2(0.6) + 1 = 2.2', 'd = \\sqrt{24.2} \\approx 4.9'])
    expect(solved.map(one => usesOf(one, known).map(({ name }) => name))).toEqual([['l'], ['P', 'mp'], ['l', 'n'], ['P', 'Q']])
  })

  it('gives two results of one line one colour, and two points in one place one name', () => {
    const page = read({ ...rhombus, stage: 'worked', plan: [{ do: 'Slopes', slope: ['AB', 'CD'] }, { do: 'Slopes', slope: ['BC', 'AD'], as: ['k1', 'k2'] }, { do: 'Middle', as: 'M', midpoint: 'AC' }, { do: 'Middle', as: 'N', midpoint: 'BD' }] })
    const worked = workedOf(page), inks = inksOf(page, worked.solved)
    expect(inks.m1).toBe(inks.m2)
    expect(inks.k1).toBe(inks.k2)
    expect(inks.m1).not.toBe(inks.k1)
    expect((graphOf(page, worked, { done: [2, 3] }).points as { label: string }[]).map(({ label }) => label).at(-1)).toBe('M, N(1, 1)')
  })

  it('reads a line however it is written', () => {
    const line = (text: string) => results({ ...distance, stage: 'worked', lines: { l: text }, plan: [{ do: 'Get y alone', isolate: 'l' }] })[0]
    expect(line('3x + y = -2')).toBe('y = -3x-2')
    expect(line('2(x - 1) = 4y')).toBe('y = \\frac{1}{2}x-\\frac{1}{2}')
    expect(line('x = 4')).toBe('x = 4')
  })

  it('says what is wrong with a plan, and on which line', () => {
    const plan = (...plan: unknown[]) => refused({ ...median, plan })
    expect(plan({ do: 'Find it', slope: 'CM' })).toContain('There is no point M yet')
    expect(plan({ do: 'Find it', midpoint: 'AB' })).toContain('has no letter')
    expect(plan({ do: 'Find it', slope: 'AB', midpoint: 'AB' })).toContain('finds 2 things')
    expect(plan({ do: 'Find it' })).toContain('does not say what it finds')
    expect(plan({ do: 'Find it', as: 'A', midpoint: 'AB' })).toContain('already the name')
    expect(plan({ do: 'Find both', slope: ['AB', 'BC'], as: 'm' })).toContain('two things')
    expect(refused({ ...distance, lines: { l: 'y = 2x + 1', k: 'y = 2x' }, plan: [{ do: 'Meet', as: 'Q', meet: ['l', 'k'] }] })).toContain('never meet')
    expect(refused({ ...distance, lines: { l: 'y = x * x' } })).toContain('not the equation of a line')
    expect(refused({ ...median, points: { A: [1, 1], B: [1, 5] }, plan: [{ do: 'Slope', slope: 'AB' }] })).toContain('undefined')
    expect(plan({ do: 'Find it', slope: 'AB', wrong: [{ answer: '4/4', say: 'No.' }] })).toContain('is right, so it is not a mistake')
    expect(refused({ ...median, answer: 4 })).toBeTruthy()
  })

  it('draws every stage of it in one window', () => {
    for (const raw of [median, distance, rhombus]) {
      const page = read(raw), worked = workedOf(page), all = page.plan.map((_, i) => i)
      const graphs = all.map(open => graphOf(page, worked, { done: all.slice(0, open), open, told: true }))
      for (const graph of graphs) expect(GraphShown.safeParse(graph).error).toBeUndefined()
      expect(new Set(graphs.map(({ x, y }) => JSON.stringify([x, y]))).size).toBe(1)
    }
    const page = read(distance)
    expect(graphOf(page, workedOf(page), { done: [0, 1, 2] }).shapes).toContainEqual(expect.objectContaining({ shape: 'angle' }))
  })
})

describe('the learner does it a line at a time', () => {
  it('goes on by itself, and a page of three lines is right once', () => {
    const engine = start(median)
    expect(answer(engine, '-1; 3')).toMatchObject({ phase: 'ask', note: '', misses: 0, answer: { todo: [1, 2] } })
    expect(answer(engine, '-1')).toMatchObject({ phase: 'ask', answer: { todo: [2] } })
    expect(answer(engine, '-x + 2')).toMatchObject({ phase: 'right', count: 1, why: expect.stringContaining('median') })
    expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'done', firstRight: ['p'] })
  })

  it('names the usual mistakes', () => {
    const say = (raw: unknown, before: string[], wrong: string) => { const engine = start(raw); before.forEach(one => answer(engine, one)); return answer(engine, wrong).note }
    expect(say(median, [], '3; -1')).toContain('the other way round')
    expect(say(median, [], '2; 3')).toMatch(/^y is right\. That is half the distance/)
    expect(say(median, [], '-2; 6')).toContain('Now halve')
    expect(say(median, ['-1;3'], '1')).toBe('Check the sign. From M to C you go right 4 and down 4, so this line falls.')
    expect(say(median, ['-1;3', '-1'], '-x + 5')).toContain('The slope is right')
    expect(say(median, ['-1;3', '-1'], '2x - 7')).toContain('goes through C(3, −1)')
    expect(say(median, ['-1;3', '-1'], '3x')).toContain('misses C(3, −1)')
    expect(say(distance, [], '1/2')).toContain('change its sign')
    expect(say(distance, [], '-2')).toContain('flip it')
    expect(say(distance, ['-1/2', '-0.5x + 2.5'], '1; 3')).toContain('on one of the lines')
    expect(say(distance, ['-1/2', '-0.5x + 2.5', '0.6; 2.2'], '24.2')).toContain('square root')
  })

  it('takes the exact root where a rounded number is asked', () => {
    const engine = start(distance)
    for (const one of ['-1/2', '-0.5x + 2.5', '0.6; 2.2']) answer(engine, one)
    expect(answer(engine, 'sqrt(24.2)').phase).toBe('right')
  })

  it('lets one number of a point be mended by itself', () => {
    const engine = start(median)
    expect(answer(engine, '5; 5').phase).toBe('hint')
    engine.send({ type: 'try-again' })
    expect(engine.read().canCheck).toBe(false)
    engine.send({ type: 'act', call: { action: 'write', text: '-1', box: 'first' } })
    expect(engine.read().canCheck).toBe(true)
    expect(engine.send({ type: 'check' }).note).toBe('x is right. Your y is too large.')
  })

  it('goes on after a line is shown, and asks only that line again at the end', () => {
    const engine = start(median)
    answer(engine, '-1; 3')
    for (const wrong of ['5', '6', '7']) answer(engine, wrong)
    expect(engine.read()).toMatchObject({ phase: 'reveal', partway: true, rightWords: '$m = -1$', why: '', steps: [{ state: 'now' }] })
    expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'ask', repeat: false, answer: { todo: [2], shown: [1] } })
    expect(answer(engine, '-x + 2').phase).toBe('right')
    expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'ask', repeat: true, answer: { todo: [1], shown: [] } })
    answer(engine, '-1')
    expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'done', firstRight: [] })
  })

  it('counts a line that was missed, also when the last is right', () => {
    const engine = start(median)
    answer(engine, '0; 0'); answer(engine, '-1; 3'); answer(engine, '-1'); answer(engine, '-x + 2')
    expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'done', firstRight: [], mastered: ['p'] })
  })

  it('opens again where it was left, at every step', () => {
    const engine = start(median)
    for (const one of ['-1; 3', '9', '-1', '-x + 2']) {
      answer(engine, one)
      const again = new LessonEngine([{ id: 'p', kind: 'problem', input: median } as PageDoc], kinds, { saved: JSON.parse(JSON.stringify(engine.save())) })
      expect(again.notices).toEqual([])
      expect(again.read()).toMatchObject({ phase: engine.read().phase, answer: engine.read().answer, note: engine.read().note })
    }
  })

  it('is not judged where Syntax solves it', () => {
    expect(start({ ...median, stage: 'worked' }).read()).toMatchObject({ phase: 'read', graded: [] })
  })
})

describe('a proof', () => {
  it('asks for more than one result, and then for all that is true', () => {
    const engine = start(rhombus), pick = (...options: number[]) => { options.forEach(option => engine.send({ type: 'act', call: { action: 'pick', option } })); return engine.send({ type: 'check' }) }
    answer(engine, '1; 1')
    expect(answer(engine, '1/2; 2').note).toMatch(/^\$m_\{1\}\$ is right\. Check the sign/)
    expect(answer(engine, '1/2; -2')).toMatchObject({ phase: 'ask', answer: { todo: [2], picked: [] } })
    expect(pick(1).note).toContain('Something else is true')
    engine.send({ type: 'try-again' })
    expect(engine.read().canCheck).toBe(false)
    expect(pick(2).note).toBe('AC and BD are not the same length: $\\sqrt{80}$ and $\\sqrt{20}$.')
    expect(pick(2, 3)).toMatchObject({ phase: 'right', rightWords: 'They cut each other in half, They cross at 90°' })
  })

  it('knows what is so from the points', () => {
    const points = Object.fromEntries(Object.entries({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3], E: [8, 6], F: [8, 0], M: [2, 1.5] }).map(([name, [x, y]]) => [name, { x: num(x!), y: num(y!) }]))
    const so = (text: string) => factOf(text, points).true
    expect(['AB parallel DC', 'AB perpendicular BC', 'AC equals BD', 'M halfway AC and M halfway BD', 'C on AE', 'AB : AF = BC : FE', 'not AB equals BC'].map(so)).toEqual(Array(7).fill(true))
    expect(['AB parallel AC', 'AB perpendicular AC', 'AB equals BC', 'M halfway AB', 'D on AE', 'AB : AF = AC : AC', 'AB parallel DC and AB equals BC'].map(so)).toEqual(Array(7).fill(false))
  })

  it('refuses a choice with nothing to decide', () => {
    const choose = (...facts: string[]) => refused({ ...rhombus, plan: [{ do: 'Say what is true', choose: facts.map((fact, i) => ({ say: `Fact ${i}`, if: fact })) }] })
    expect(choose('AC equals BD', 'AB parallel BC')).toContain('None of these is true')
    expect(choose('AB parallel CD', 'AC perpendicular BD')).toContain('All of these are true')
    expect(choose('AB meets CD', 'AB parallel CD')).toContain('does not read')
    expect(choose('AZ equals CD', 'AB parallel CD')).toContain('no point Z')
  })
})

it('never says more than the page keeps room for', () => {
  for (const [raw, tries] of [[median, ['3; -1', '2; 3', '-2; 6', '9; 9']], [distance, ['2', '1/2', '-2', '7']]] as const) {
    const page = read(raw), longest = repliesOf(q, { id: 'p', kind: 'problem', input: page })[0]!.length
    for (const one of tries) expect(answer(start(raw), one).note.length).toBeLessThanOrEqual(longest)
  }
  const at = q.begin(read(rhombus)) as ProblemAnswer
  expect(q.hints!(read(rhombus), at)).toHaveLength(3)
})
