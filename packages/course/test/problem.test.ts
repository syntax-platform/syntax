import { describe, expect, it } from 'vitest'
import { LessonEngine, repliesOf, type PageDoc } from '../src/index.js'
import { briefWorkingOf, courseLessonTypes, foundLatex, graphOf, inksOf, usesOf, workedOf, workingOf, type ProblemAnswer, type ProblemInput } from '../src/parts/index.js'
import { GraphShown } from '../src/figures/graph.js'
import { factOf } from '../src/solving/facts.js'
import { num, readLine } from '../src/solving/find.js'

const lessonTypes = courseLessonTypes(), lessonType = lessonTypes.get('problem')!, q = lessonType.question!
const read = (raw: unknown) => lessonType.input.parse(raw) as ProblemInput
const refused = (raw: unknown) => lessonType.input.safeParse(raw).error?.issues.map(issue => issue.message).join(' ') ?? ''
const median = lessonType.example as ProblemInput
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

const start = (input: unknown) => new LessonEngine([{ id: 'p', kind: 'problem', input } as PageDoc], lessonTypes)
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
    expect(workingOf(solved[2]!, known)).toEqual(['2x + 1 = -\\frac{1}{2}x + \\frac{5}{2}', '\\frac{5}{2}x = \\frac{3}{2} \\ \\rightarrow\\ x = 0.6', 'y = 2(0.6) + 1 = 2.2'])
  })

  it('says which side each of two slopes belongs to', () => {
    const page = read(rhombus), { solved } = workedOf(page)
    expect(foundLatex(solved[1]!)).toMatch(/^m_\{AC\} = .*m_\{BD\} = /)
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

  it('needs no point where two lines are given', () => {
    const page = read({ prompt: 'Where do these two lines meet?', stage: 'guided', lines: { l: 'x + y = 10', n: '2x - y = 5' }, plan: [{ do: 'Get y alone', isolate: 'l' }, { do: 'Get y alone', isolate: 'n' }, { do: 'Find where they meet', as: 'P', meet: ['l', 'n'] }] })
    const worked = workedOf(page)
    expect(worked.solved.map(one => foundLatex(one))).toEqual(['y = -x+10', 'y = 2x-5', 'P(5, 5)'])
    const { x, y } = graphOf(page, worked, { done: [] }) as { x: { min: number; max: number }; y: { min: number; max: number } }
    expect(inksOf(page, worked.solved)).toMatchObject({ n: 'orange' })
    expect(x.min < 5 && x.max > 5 && y.min < 5 && y.max > 5).toBe(true)
    expect(refused({ prompt: 'Nothing is given here.', stage: 'guided', plan: [{ do: 'Add', value: '1 + 1' }] })).toContain('needs a point or a line')
  })

  it('gives every graph a window that keeps its steps equal, so that 90° looks like it', () => {
    const plan = [{ do: 'Flip and negate the slope', perpendicular: 'l' }, { do: 'Write the line', as: 'n', line: { through: 'P', slope: 'mp' } }, { do: 'Find where they meet', as: 'Q', meet: ['l', 'n'] }]
    const shapes = ['3x + y = -2', 'y = x + 2', 'y = 2x - 10', 'y = -3x + 7', 'x + 4y = 9'].flatMap(l => [[3, 1], [0, 0], [5, -2], [-6, 5], [9, 2]].flatMap(P => [[], undefined].map(named => {
      const page = read({ prompt: 'Find where they meet.', stage: 'guided', points: { P }, lines: { l }, plan })
      const { x, y } = graphOf(page, workedOf(page), { done: [0, 1, 2], named }) as Record<'x' | 'y', { min: number; max: number }>
      return (y.max - y.min) / (x.max - x.min)
    })))
    expect(Math.max(...shapes)).toBeLessThanOrEqual(1.15)
    expect(Math.min(...shapes)).toBeGreaterThanOrEqual(0.28)
  })

  it('finds a point from formulas, and refuses one that is not exact', () => {
    const centroid = (x: string) => ({ prompt: 'Find the centroid of the triangle.', stage: 'guided', points: { A: [0, 0], B: [4, 0], C: [4, 3] }, plan: [{ do: 'Average the corners', as: 'G', point: [x, '(A.y + B.y + C.y) / 3'] }] })
    expect(results(centroid('(A.x + B.x + C.x) / 3'))).toEqual(['G(\\frac{8}{3}, 1)'])
    expect(answer(start(centroid('(A.x + B.x + C.x) / 3')), '8/3; 1').phase).toBe('right')
    expect(refused(centroid('sqrt(2)'))).toContain('cannot be a place')
  })

  it('writes a circle, draws it, and names the radius for what it is', () => {
    const circle = { prompt: 'Write the equation of the circle through P.', stage: 'guided', points: { O: [0, 0], P: [3, 4] }, plan: [{ do: 'Write the circle', circle: { centre: 'O', through: 'P' } }] }
    expect(results(circle)).toEqual(['x^2 + y^2 = 25'])
    expect(results({ ...circle, points: { O: [1, -2], P: [3, 1] } })).toEqual(['(x - 1)^2 + (y + 2)^2 = 13'])
    expect(answer(start(circle), '5').note).toContain('That is the radius')
    const page = read(circle), graph = graphOf(page, workedOf(page), { done: [0] })
    expect(GraphShown.safeParse(graph).error).toBeUndefined()
    expect(graph).toMatchObject({ shapes: expect.arrayContaining([expect.objectContaining({ shape: 'circle' })]) })
    expect((graph.x as { min: number }).min).toBeLessThan(-5)
  })

  it('compares up to four lengths or slopes, but never asks for more than two', () => {
    const square = (stage: string, plan: object) => ({ prompt: 'What are the sides of this shape?', stage, points: { R: [3, 2], S: [0, 4], T: [-2, 1], U: [1, -1] }, plan: [plan] })
    expect(results(square('worked', { do: 'Sides', length: ['RS', 'ST', 'TU', 'UR'] }))).toEqual(['RS = ST = TU = UR = \\sqrt{13}'])
    const slopes = read(square('worked', { do: 'Slopes', slope: ['RS', 'ST', 'TU', 'UR'] })), worked = workedOf(slopes), inks = inksOf(slopes, worked.solved)
    expect(foundLatex(worked.solved[0]!)).toBe('m_{RS} = m_{TU} = -\\frac{2}{3},\\ \\ m_{ST} = m_{UR} = \\frac{3}{2}')
    expect(briefWorkingOf(worked.solved[0]!, worked.known)[0]).toMatch(/^m_\{RS\} =/)
    expect(inks.m1).toBe(inks.m3)
    expect(inks.m1).not.toBe(inks.m2)
    expect(refused(square('guided', { do: 'Sides', length: ['RS', 'ST', 'TU', 'UR'] }))).toContain('too many to type')
    expect(refused(square('worked', { do: 'Sides', length: ['RS', 'ST', 'TU'], as: ['a', 'b'] }))).toContain('finds 3 things and has 2 names')
  })

  it('gives slopes one colour only where the sides are parallel, whatever line of the plan they are on', () => {
    // Only AB and DC are parallel.
    const trapezoid = (...pairs: string[][]) => read({ prompt: 'What shape is ABCD?', stage: 'guided', points: { A: [-6, 1], B: [2, -5], C: [6, 1], D: [2, 4] }, plan: pairs.map((slope, i) => ({ do: 'Find two slopes', slope, as: [`a${i}`, `b${i}`] })) })
    const sides = (page: ProblemInput, done: number[], open?: number) => {
      const { shapes } = graphOf(page, workedOf(page), { done, open }) as { shapes: { shape: string; of: string[]; color: string }[] }
      return Object.fromEntries(shapes.filter(({ shape }) => shape === 'segment').map(({ of, color }) => [of.join(''), color]))
    }
    for (const pairs of [[['AB', 'DC'], ['BC', 'AD']], [['AB', 'BC'], ['DC', 'AD']]]) {
      const now = sides(trapezoid(...pairs), [0, 1])
      expect(now.AB).toBe(now.DC)
      expect(new Set([now.AB, now.BC, now.AD]).size).toBe(3)
    }
    // While two are asked for they look the same, and like nothing that was found.
    const asked = sides(trapezoid(['AB', 'BC'], ['DC', 'AD']), [0], 1)
    expect(asked.DC).toBe(asked.AD)
    expect([asked.AB, asked.BC]).not.toContain(asked.DC)
  })

  it('forgets the colours of the lengths once slopes are compared', () => {
    const page = read({ prompt: 'Show that RSTU is a square.', stage: 'worked', points: { R: [3, 2], S: [0, 4], T: [-2, 1], U: [1, -1] }, draw: ['RSTU'], plan: [{ do: 'Find the lengths', length: ['RS', 'ST', 'TU', 'UR'] }, { do: 'Find the slopes', slope: ['RS', 'ST'] }] })
    const sides = (done: number[]) => Object.fromEntries((graphOf(page, workedOf(page), { done }).shapes as { shape: string; of: string[]; color: string }[]).filter(({ shape }) => shape === 'segment').map(({ of, color }) => [of.join(''), color]))
    expect(new Set(Object.values(sides([0]))).size).toBe(1)
    const last = sides([0, 1])
    expect(last.RS).not.toBe(last.ST)
    expect([last.TU, last.UR]).toEqual(['blue', 'blue'])
  })

  it('gives two points in one place one name', () => {
    const page = read({ ...rhombus, stage: 'worked', plan: [{ do: 'Slopes', slope: ['AB', 'CD'] }, { do: 'Slopes', slope: ['BC', 'AD'], as: ['k1', 'k2'] }, { do: 'Middle', as: 'M', midpoint: 'AC' }, { do: 'Middle', as: 'N', midpoint: 'BD' }] })
    const worked = workedOf(page)
    expect((graphOf(page, worked, { done: [2, 3] }).points as { label: string }[]).map(({ label }) => label).at(-1)).toBe('M and N(1,\u00a01)')
    const labels = (...named: string[]) => (graphOf(page, worked, { done: [2, 3], named }).points as { label: string }[]).map(({ label }) => label)
    expect(labels('A', 'N')).toEqual(['A(5,\u00a03)', 'B', 'C', 'D', 'M and N(1,\u00a01)'])
    expect(labels()).toEqual(['A', 'B', 'C', 'D', 'M and N'])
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
    expect(say(median, ['-1;3', '-1'], '2x - 7')).toContain('goes through C(3,\u00a0−1)')
    expect(say(median, ['-1;3', '-1'], '3x')).toContain('misses C(3,\u00a0−1)')
    expect(say(distance, [], '1/2')).toContain('change its sign')
    expect(say(distance, [], '-2')).toContain('flip it')
    // 1 turned over is 1, so a learner who only copied it has flipped nothing.
    expect(say({ ...distance, lines: { l: 'y = x + 1' } }, [], '1')).toBe('Now change its sign.')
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
      const again = new LessonEngine([{ id: 'p', kind: 'problem', input: median } as PageDoc], lessonTypes, { saved: JSON.parse(JSON.stringify(engine.save())) })
      expect(again.notices).toEqual([])
      expect(again.read()).toMatchObject({ phase: engine.read().phase, answer: engine.read().answer, note: engine.read().note })
    }
  })

  it('is not judged where Syntax solves it', () => {
    expect(start({ ...median, stage: 'worked' }).read()).toMatchObject({ phase: 'read', graded: [] })
  })
})

describe('a proof', () => {
  it('says once that all sides are one length', () => {
    const points = { R: [3, 2], S: [0, 4], T: [-2, 1], U: [1, -1] }
    const places = Object.fromEntries(Object.entries(points).map(([name, [x, y]]) => [name, { x: num(x!), y: num(y!) }]))
    expect(factOf('RS equals ST and ST equals TU and TU equals UR and RS perpendicular ST', places).why).toBe('All four sides are $\\sqrt{13}$. RS and ST meet at 90°: the slopes are $-\\frac{2}{3}$ and $\\frac{3}{2}$.')
    expect(factOf('RS equals ST and ST equals TU and RS perpendicular ST', places).reasons).toHaveLength(2)
    expect(factOf('RS equals ST and TU equals UR and ST equals TU', places).reasons).toEqual(['All four sides are $\\sqrt{13}$.'])
    expect(factOf('RS equals ST and ST equals TU', places).why).toBe('RS, ST and TU are $\\sqrt{13}$.')
    expect(factOf('RS equals ST', places).why).toBe('RS and ST are the same length: $\\sqrt{13}$.')
  })

  it('does not say slopes again that the plan has found, and says them in a reply', () => {
    const points = { A: { x: num(0), y: num(0) }, B: { x: num(4), y: num(2) }, C: { x: num(3), y: num(4) }, D: { x: num(-1), y: num(2) } }
    const square = (slopes: string[]) => factOf('AB perpendicular BC and AB parallel DC', points, {}, slopes)
    expect(square(['BA', 'BC', 'DC']).reasons).toEqual(['AB and BC meet at 90°.', 'AB and DC are parallel.'])
    expect(square(['AB', 'BC']).reasons).toEqual(['AB and BC meet at 90°.', 'AB and DC are parallel: both slopes are $\\frac{1}{2}$.'])
    expect(square(['AB', 'BC', 'DC']).why).toBe(square([]).why)
    expect(factOf('AB perpendicular DC', points, {}, ['AB', 'DC']).why).toContain('do not meet at 90°: the slopes are')
  })

  it('asks for more than one result, and then for all that is true', () => {
    const engine = start(rhombus), pick = (...options: number[]) => { options.forEach(option => engine.send({ type: 'act', call: { action: 'pick', option } })); return engine.send({ type: 'check' }) }
    answer(engine, '1; 1')
    expect(answer(engine, '1/2; 2').note).toMatch(/^\$m_\{AC\}\$ is right\. Check the sign/)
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

  it('knows how many times two lines meet', () => {
    const so = (l: string, n: string) => ['l meets n', 'l parallel n', 'l same n'].map(fact => factOf(fact, {}, { l: readLine(l), n: readLine(n) }).true)
    expect(so('y = x', 'y = -x + 4')).toEqual([true, false, false])
    expect(so('y = 2x', '2y = 4x + 2')).toEqual([false, true, false])
    expect(so('x + y = 2', '2x + 2y = 4')).toEqual([false, false, true])
    expect(so('x = 1', 'x = 3')).toEqual([false, true, false])
    expect(factOf('l parallel n', {}, { l: readLine('y = 2x'), n: readLine('y = 2x + 1') }).why).toContain('They never meet')
    expect(() => factOf('l meets k', {}, { l: readLine('y = x') })).toThrow('There is no line k yet')
  })

  it('compares two angles exactly', () => {
    const points = Object.fromEntries(Object.entries({ A: [0, 0], B: [4, 0], C: [4, 3], D: [8, 0], E: [8, 6], F: [-4, 3] }).map(([name, [x, y]]) => [name, { x: num(x!), y: num(y!) }]))
    expect(factOf('angle ACB equals angle AED', points)).toMatchObject({ true: true, why: 'Angle ACB and angle AED are the same: 53.1°.' })
    expect(factOf('angle BAC equals angle ACB', points).true).toBe(false)
    // One is as far over 90° as the other is under it.
    expect(factOf('angle BAC equals angle BAF', points).true).toBe(false)
    expect(() => factOf('angle ABB equals angle ADE', points)).toThrow('is not an angle')
  })

  it('shows the lines that a choice is about', () => {
    const page = read({ prompt: 'How often do these two lines meet?', stage: 'guided', lines: { l: 'y = 2x', n: 'y = 2x + 3' }, plan: [{ do: 'Say how often', choose: [{ say: 'Once', if: 'l meets n' }, { say: 'Never', if: 'l parallel n' }] }] })
    const { solved, known } = workedOf(page)
    expect(usesOf(solved[0]!, known).map(({ latex }) => latex)).toEqual(['y = 2x', 'y = 2x+3'])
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
