import { describe, expect, it } from 'vitest'
import { answerTo, chanceAt, circuitOf, drawCircuit, resultsAt, sayValue, startSetting, stopsOfControl, type ChangeAndSeeInput } from '../src/index.js'
import { CHANCE_PAGE, CIRCUIT_PAGES } from '../src/plan.js'
import { changeAndSeeInput, changeAndSeeType, MOST_SETTINGS } from '../src/lesson-types/change-and-see.js'

const { question, example } = changeAndSeeType
const q = question!
type Raw = Record<string, unknown>
const lights: Raw = {
  prompt: 'Light only the kitchen.', controls: [{ name: 'main' }, { name: 'left' }, { name: 'right' }],
  results: [{ name: 'kitchen', formula: 'main and left' }, { name: 'hall', formula: 'main and right' }], circuit: true, goal: 'kitchen and not hall',
}
const read = (input: unknown) => changeAndSeeInput.parse(input) as ChangeAndSeeInput
const refusals = (input: unknown) => {
  const result = changeAndSeeInput.safeParse(input)
  return result.success ? [] : result.error.issues.map(issue => ({ code: (issue as { params?: { code?: string; fix?: string } }).params?.code, says: issue.message, fix: (issue as { params?: { fix?: string } }).params?.fix ?? '', at: issue.path.join('.') }))
}
/** One number and what follows from it. */
const one = (patch: Raw = {}, control: Raw = {}) => ({ prompt: 'x', controls: [{ name: 'n', min: 0, max: 10, ...control }], results: [{ name: 'twice', formula: 'n * 2' }], goal: 'twice = 8', ...patch })

describe('a page the learner tries out', () => {
  it('finds the answer nobody wrote', () => {
    expect(answerTo(read(example))).toEqual({ meal: 50, tip: 10, delivery: true })
    expect(q.rightWords(read(example))).toBe('Meal £50, Tip 10%, Delivery on')
    expect(answerTo(read(lights))).toEqual({ main: true, left: true, right: false })
  })

  it('can work the circuits an AI is shown', () => {
    expect(CIRCUIT_PAGES.map(refusals)).toEqual([[], [], []])
    expect(CIRCUIT_PAGES.map(page => answerTo(read(page)))).toEqual([{ main: true, left: false, right: true }, { battery: 9, bulbs: 3 }, { batteries: 4, key: true }])
  })

  it('says how two results stand to each other when the goal compares them', () => {
    const wires = read({ prompt: 'Make B give off twice as much heat as A.', controls: [{ name: 'a_ohms', min: 1, max: 4 }, { name: 'b_ohms', min: 1, max: 9 }], results: [{ name: 'a', label: 'Heat in A', formula: '4 * a_ohms', unit: 'W' }, { name: 'b', label: 'Heat in B', formula: '4 * b_ohms', unit: 'W' }], goal: 'b = 2 * a' })
    expect(q.judge(wires, { a_ohms: 2, b_ohms: 3 })?.note).toBe('While Heat in A is 8 W, Heat in B should be 16 W, and it is 12 W.')
    expect(q.judge(read({ ...wires, goal: '2 * a < b' }), { a_ohms: 2, b_ohms: 3 })?.note).toBe('While Heat in A is 8 W, Heat in B should be more than 16 W, and it is 12 W.')
    expect(q.judge(read({ ...wires, goal: 'a = 16 or b = 36' }), { a_ohms: 2, b_ohms: 3 })?.note).toBe('Now Heat in A is 8 W and Heat in B is 12 W.')
  })

  it('says what is still wrong from the setting in front of the learner', () => {
    const input = read(example)
    expect(q.judge(input, { meal: 40, tip: 10, delivery: false })).toEqual({ outcome: 'wrong', note: 'Bill should be £60, and it is £44. Delivery should be on, and it is off.' })
    expect(q.judge(read(lights), { main: true, left: false, right: true })?.note).toBe('Kitchen should be lit, and it is dark. Hall should be dark, and it is lit.')
    const dollars = read({ ...example, controls: example.controls.map(control => ({ ...control, ...(control.unit === '£' ? { unit: '$' } : {}) })), results: [{ ...example.results[0], unit: '$' }] })
    expect(q.judge(dollars, { meal: 30, tip: 0, delivery: true })?.note).toBe('Bill should be 60 dollars, and it is 35 dollars.')
  })

  it('gives only hints that are true of every way to do it', () => {
    const input = read(example)
    expect(q.hints!(input, { meal: 30, tip: 10, delivery: true })).toEqual(['Meal has to go up.'])
    expect(q.hints!(input, { meal: 50, tip: 20, delivery: true })).toEqual(['Tip has to come down.'])
    expect(q.hints!(read(lights), { main: true, left: true, right: true })).toEqual(['Trace the loop through Hall. It needs a gap somewhere.', 'Look at Right again.'])
    const pair = read({ prompt: 'x', controls: [{ name: 'a', min: 0, max: 4 }, { name: 'b', min: 0, max: 4 }], results: [{ name: 'sum', formula: 'a + b' }], goal: 'sum = 4' })
    expect(q.hints!(pair, { a: 0, b: 0 })).toEqual(['Changing one thing is enough now.'])
    expect(q.rightWords(pair)).toMatch(/^One way: /)
  })

  it('refuses a goal that is met at the start, met by everything, or met by nothing', () => {
    expect(refusals(one({ goal: 'twice < 5' }, { start: 1 }))).toMatchObject([{ code: 'change-and-see-goal-met' }])
    expect(refusals(one({ goal: 'twice >= 0' }))).toMatchObject([{ code: 'change-and-see-goal-met', says: expect.stringContaining('Every setting') }])
    expect(refusals(one({ goal: 'twice = 9' }))).toMatchObject([{ code: 'change-and-see-goal-unreachable', fix: expect.stringMatching(/nearest is N (4|5), where twice is (8|10)/) }])
    expect(refusals({ ...lights, goal: 'kitchen and not kitchen' })).toMatchObject([{ code: 'change-and-see-goal-unreachable' }])
  })

  it('starts where there is something to do, when the author did not say', () => {
    expect(startSetting(read(one()))).toEqual({ n: 0 })
    expect(startSetting(read(one({ goal: 'twice < 5' })))).toEqual({ n: 10 })
    const nurse = one({ goal: 'twice < 6 or twice > 14' })
    expect(startSetting(read(nurse))).toEqual({ n: 3 })
    const margin = read({ prompt: 'Get the margin below 2.', controls: [{ name: 'sample', min: 10, max: 500, step: 10 }, { name: 'spread', min: 1, max: 30 }], results: [{ name: 'margin', formula: '1.96 * spread / sqrt(sample)', unit: '' }], goal: 'margin < 2' })
    expect(startSetting(margin)).toEqual({ sample: 10, spread: 30 })
  })

  const stall: Raw = { prompt: 'Make the most profit.', controls: [{ name: 'price', min: 0, max: 200, step: 10, unit: 'p' }], results: [{ name: 'customers', formula: '100 - price / 2' }, { name: 'profit', formula: '(price - 20) * customers', unit: 'p' }], goal: 'most(profit)' }
  it('finds the most or the least there is, and keeps the number for the learner to find', () => {
    const input = read(stall)
    expect(answerTo(input)).toEqual({ price: 110 })
    expect(q.judge(input, { price: 110 })?.outcome).toBe('right')
    expect(q.judge(input, { price: 80 })).toEqual({ outcome: 'wrong', note: 'Profit should be the most it can be, and it is 3,600 p.' })
    expect(answerTo(read({ ...stall, goal: 'most(profit) and customers >= 60' }))).toEqual({ price: 80 })
    expect(answerTo(read({ prompt: 'Use the least card.', controls: [{ name: 'side', min: 1, max: 10 }], results: [{ name: 'card', formula: 'side^2 + 108 / side * 4' }], goal: 'least(card)' }))).toEqual({ side: 6 })
  })

  it('takes the nearest there is to a number no setting gives, and says about', () => {
    const phone = { prompt: 'Make the battery last about 12 hours.', controls: [{ name: 'screen', min: 1, max: 9 }], results: [{ name: 'life', formula: '84.2 / screen', unit: 'hours' }], goal: 'life = 12' }
    const input = read(phone)
    expect(answerTo(input)).toEqual({ screen: 7 })
    expect(q.judge(input, { screen: 7 })?.outcome).toBe('right')
    expect(q.judge(input, { screen: 8 })?.note).toBe('Life should be about 12 hours, and it is about 10.53 hours.')
    expect(refusals({ ...phone, prompt: 'Make it last exactly 12 hours.' })).toMatchObject([{ code: 'change-and-see-goal-unreachable', at: 'prompt', says: expect.stringContaining('The nearest is 12.03') }])
  })

  it('refuses a goal only the very ends meet, and a unit that is a note', () => {
    expect(refusals(one({ goal: 'twice = 20' }))).toMatchObject([{ code: 'change-and-see-goal-end', fix: expect.stringContaining('Widen') }])
    expect(refusals(one({ results: [{ name: 'twice', formula: 'n * 2', unit: '(1 = yes)' }] }))).toMatchObject([{ code: 'change-and-see-unit' }])
  })

  it('refuses a goal that hands the learner the setting', () => {
    expect(refusals(one({ goal: 'n = 4 and twice > 5' }))).toMatchObject([{ code: 'change-and-see-goal', fix: 'Take "n = 4" out, and ask for what should follow from it.' }])
  })

  it('refuses a question about the most whose goal is not the most, and a most with nothing to weigh up', () => {
    expect(refusals({ ...stall, goal: 'profit > 3000' })).toMatchObject([{ code: 'change-and-see-goal-most', fix: expect.stringContaining('"most(profit)"') }])
    expect(refusals({ ...stall, prompt: 'Make at least 30 pounds: a profit of more than 3,000.', goal: 'profit > 3000' })).toEqual([])
    const loose = { ...stall, controls: [...stall.controls as Raw[], { name: 'customers', min: 0, max: 100, step: 5 }], results: [(stall.results as Raw[])[1]] }
    expect(refusals(loose)).toMatchObject([{ code: 'change-and-see-goal-end', says: expect.stringContaining('Price 200 p, Customers 100') }])
    expect(refusals({ ...stall, goal: 'not most(profit)' })).toMatchObject([{ code: 'change-and-see-goal' }])
    expect(refusals({ ...stall, goal: 'most(price * 2)' })).toMatchObject([{ code: 'change-and-see-goal' }])
    expect(refusals({ ...stall, goal: 'max(profit)' })[0]?.says).toContain('the goal is most( )')
  })

  it('reads a name without its unit, and asks for words when two would read the same', () => {
    const seesaw = { prompt: 'x', controls: [{ name: 'ana_kg', min: 20, max: 60, step: 10, unit: 'kg' }, { name: 'ana_m', min: 1, max: 3, unit: 'm' }], results: [{ name: 'turn', formula: 'ana_kg * ana_m' }], goal: 'turn = 90' }
    expect(refusals(seesaw)).toMatchObject([{ code: 'change-and-see-label', at: 'controls.1.label' }])
    expect(refusals(one({ results: [{ name: "Ana's turn", formula: 'n * 2' }] }))).toMatchObject([{ code: 'change-and-see-name', fix: 'Use "name": "Anas_turn" and "label": "Ana\'s turn".' }])
  })

  it('says exactly how to mend a faulty control, formula or goal', () => {
    const found = (input: unknown) => refusals(input)[0]
    expect(found(one({}, { max: 1000 }))).toMatchObject({ code: 'change-and-see-stops', fix: 'Use "step": 10.' })
    expect(found(one({}, { step: 4, start: 5 }))).toMatchObject({ code: 'change-and-see-start', fix: 'Use "start": 4 or 8.' })
    expect(found(one({}, { max: undefined }))).toMatchObject({ code: 'change-and-see-control', at: 'controls.0.max' })
    expect(found(one({}, { name: 'max' }))).toMatchObject({ code: 'change-and-see-name' })
    expect(found(one({ results: [{ name: 'n', formula: 'n' }] }))).toMatchObject({ code: 'change-and-see-name' })
    expect(found(one({ results: [{ name: 'twice', formula: 'm * 2' }] }))).toMatchObject({ code: 'change-and-see-formula', says: expect.stringContaining('The names are: n') })
    expect(found(one({ results: [{ name: 'twice', formula: '8 / n' }] }))).toMatchObject({ code: 'change-and-see-no-value', says: expect.stringContaining('when N 0') })
    expect(found(one({ goal: 'twice' }))).toMatchObject({ code: 'change-and-see-goal' })
    expect(found(one({ goal: 'n = 4' }))).toMatchObject({ code: 'change-and-see-goal', fix: 'Ask for a result: twice.' })
    expect(found({ ...one(), controls: [{ name: 'n', min: 0, max: 10 }, { name: 'spare' }] })).toMatchObject({ code: 'change-and-see-unused', at: 'controls.1' })
  })

  it('never tries more settings than it promises, whatever a course asks for', () => {
    const wide = { prompt: 'x', controls: ['a', 'b', 'c', 'd', 'f'].map(name => ({ name, min: 0, max: 1, step: 0.01 })), results: [{ name: 'sum', formula: 'a + b + c + d + f' }], goal: 'sum = 3' }
    expect(refusals(wide)).toMatchObject([{ code: 'change-and-see-settings' }])
    for (const step of [1e-300, 1e-12, 5e-324]) expect(refusals(one({}, { step }))[0]?.code).toBe('change-and-see-stops')
    // The heaviest page there can be: every setting, every formula as long as it may be, and no way to do it.
    const long = Array.from({ length: 40 }, () => 'sin(a*b)').join('+').slice(0, 230)
    const heavy = { prompt: 'x', controls: [{ name: 'a', min: 0, max: 99 }, { name: 'b', min: 0, max: 99 }, { name: 'c' }], results: ['r', 's', 't', 'u', 'v', 'w'].map(name => ({ name, formula: `${long.slice(0, long.lastIndexOf('+'))}+c` })), goal: 'r > 999' }
    expect(MOST_SETTINGS).toBe(100 * 100 * 2)
    const start = performance.now()
    expect(refusals(heavy)).toMatchObject([{ code: 'change-and-see-goal-unreachable' }])
    expect(performance.now() - start).toBeLessThan(10_000)
  }, 20_000)
})

describe('a chance to try out', () => {
  it('says a number that was rounded is about that, and one that was not is that', () => {
    const bag = read(CHANCE_PAGE)
    expect(q.judge(bag, { red: 2, blue: 5 })?.note).toBe('Chance of red should be 25%, and it is about 28.57%.')
    expect(q.judge(bag, { red: 2, blue: 3 })?.note).toBe('Chance of red should be 25%, and it is 40%.')
  })

  it('is read from the setting, as a part of 1', () => {
    const bag = read(CHANCE_PAGE)
    expect(answerTo(bag)).toEqual({ red: 2, blue: 6 })
    expect(chanceAt(bag, { red: 2, blue: 6 })).toBe(0.25)
    expect(chanceAt(read({ ...CHANCE_PAGE, results: [{ name: 'win', formula: 'red / (red + blue)' }], goal: 'win = 0.25' }), { red: 1, blue: 1 })).toBe(0.5)
    expect(chanceAt(read(example), { meal: 30, tip: 0, delivery: true })).toBeNull()
  })

  it('has to be a chance', () => {
    const fault = (patch: Raw) => refusals({ ...CHANCE_PAGE, ...patch }).map(({ code, says, fix }) => [code, says, fix])
    expect(fault({ play: 'red' })).toEqual([['change-and-see-play', '"red" is not a result on this page.', 'Use the name of the result that is a chance: win.']])
    expect(fault({ results: [{ name: 'win', formula: '100 * red / (red + blue)' }] })).toEqual([['change-and-see-play', '"win" goes from 10 to 83.33, so it is not a chance.', 'If it is a percentage, give that result "unit": "%".']])
    expect(fault({ results: [{ name: 'win', formula: 'red > blue' }], goal: 'win' })[0]?.[1]).toBe('"win" is not a number, so it is not a chance.')
  })
})

describe('the circuit', () => {
  it('is not drawn when no drawing would be true, and the page is kept', () => {
    const either = { ...lights, results: [{ name: 'kitchen', formula: 'main != left' }, { name: 'hall', formula: 'right' }] }
    expect(circuitOf(read(lights))).not.toBeNull()
    expect(circuitOf(read(either))).toBeNull()
    expect(circuitOf(read({ ...lights, results: [{ name: 'kitchen', formula: 'main and left' }], goal: 'kitchen and not right' }))).toBeNull()
  })

  const nets = [
    [['main and left', 'main and right']], [['a and (b or c)']], [['(a or b) and c', 'c and d']], [['a', 'b', 'c']], [['a and b and c']], [['a or b', 'a or b']],
  ]
  it.each(nets)('of %j lights just the lamps whose formula is true', formulas => {
    const names = [...new Set(formulas.join(' ').match(/\b(?!and|or)[a-z]+\b/g))]
    const input = read({ prompt: 'x', controls: names.map(name => ({ name })), results: formulas.map((formula, i) => ({ name: `lamp${i}`, formula })), circuit: true, goal: 'lamp0' })
    const net = circuitOf(input)!
    for (let bits = 0; bits < 2 ** names.length; bits += 1) {
      const setting = Object.fromEntries(names.map((name, i) => [name, Boolean(bits & (1 << i))]))
      const { parts, on } = drawCircuit(net, setting)
      const lamps = Object.fromEntries(parts.filter(part => part.t === 'lamp').map(part => [part.name, part.on]))
      const { ...results } = resultsAt(input, setting)
      expect(lamps).toEqual(Object.fromEntries(input.results.map(({ name }) => [name, results[name]])))
      expect(on).toBe(Object.values(lamps).includes(true))
      expect(parts.filter(part => part.t === 'switch').map(part => part.name).sort()).toEqual([...names].sort())
    }
  })
})

it('says a number with its unit', () => {
  expect([sayValue(0.5, '£'), sayValue(1250, '£'), sayValue(-3.456, '$'), sayValue(12.5, '%'), sayValue(0.1, 'm'), sayValue(true)]).toEqual(['£0.50', '£1,250', '−$3.46', '12.5%', '0.1 m', 'on'])
})

it('keeps a number on stops that can be typed', () => {
  expect(stopsOfControl({ name: 'n', min: 0, max: 0.3, step: 0.1 })).toEqual([0, 0.1, 0.2, 0.3])
})
