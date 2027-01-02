import { describe, expect, it } from 'vitest'
import { fitted, widened, WIDEST, type View } from '../src/lesson-types/core/simulation/fit.js'
import type { Box } from '../src/lesson-types/core/simulation/define.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { LessonEngine } from '../src/lesson.js'
import { typesFor } from '../src/offered.js'
import { tidyPages } from '../src/plan.js'
import { count, measured, readingsOf, type Inside, type Thing } from '../src/lesson-types/core/simulation/define.js'
import { controlsOfScreen, type SimulationInput } from '../src/lesson-types/core/simulation/index.js'
import { ALL_SIMULATIONS, controlsOn, lineOn, simulationAt, simulationsAbout, SIMULATIONS } from '../src/lesson-types/simulations.js'
import { goalInWords, meets, missInWords, tidySum } from '../src/lesson-types/core/simulation/goal.js'
import { inWholes, settle } from '../src/lesson-types/core/simulation/steady.js'

const light = { prompt: 'Aim the laser.', name: 'bending-light', steps: ['Drag the laser down.'], goal: { angle: 45 } }
const { maths, science } = SIMULATIONS
const refused = (input: object, { type } = science) => type.input.safeParse({ ...light, ...input }).error?.issues[0]?.message
const slope = maths.type.example
const judged = (now: Record<string, number | string | boolean | null>, input: SimulationInput = slope) => maths.type.question!.judge(input, { now, touched: true })

describe('simulations', () => {
  it('are each in one subject, and each screen of one has its own place and something to check', () => {
    const all = Object.values(SIMULATIONS).flatMap(({ simulations }) => Object.entries(simulations))
    expect(new Set(all.map(([name]) => name)).size).toBe(all.length)
    for (const [name, { screens }] of all) {
      expect(new Set(Object.values(screens).map(({ n }) => n)).size, name).toBe(Object.keys(screens).length)
      for (const screen of Object.values(screens)) expect(Object.keys(readingsOf(screen)), `${name} ${screen.title}`).not.toEqual([])
    }
  })
  it('hide only what they have, and a switch can be said the other way round', () => {
    for (const [name, { screens }] of Object.entries(ALL_SIMULATIONS)) for (const screen of Object.values(screens)) {
      for (const held of Object.values(screen.hide ?? {}).flatMap(({ holds = [] }) => holds)) expect({ ...screen.set, ...screen.tells }, `${name} ${held}`).toHaveProperty([held])
      for (const thing of Object.values(readingsOf(screen))) if (thing.kind === 'switch') expect(missInWords(thing, true, false)).toMatch(/ not .* yet\.$/)
    }
  })
  it('open on the screen that is named, or else the first', () => {
    expect(simulationAt({ name: 'bending-light', screen: 'prisms' })?.screen.n).toBe(2)
    expect(simulationAt({ name: 'bending-light' })?.screen.n).toBe(1)
  })
  it('say what there is when a name or a screen is wrong', () => {
    expect(refused({ name: 'bending-lite' })).toContain('bending-light')
    expect(refused({ screen: 'prism' })).toContain('prisms')
  })
  it('belong to the lesson type of their own subject, and to no other', () => {
    expect(refused({ name: 'graphing-lines', goal: { slope: 1.5 } })).toMatch(/no simulation "graphing-lines".*bending-light/)
    expect(refused({}, maths)).toMatch(/no simulation "bending-light".*graphing-lines/)
    for (const [subject, { type }] of Object.entries(SIMULATIONS)) {
      expect(Object.keys(typesFor(subject))).toContain(type.kind)
      for (const other of ['maths', 'science', 'coding'].filter(one => one !== subject)) expect(Object.keys(typesFor(other))).not.toContain(type.kind)
    }
  })
  it('take only what their screen can set and hide, and say what that is', () => {
    expect(refused({ set: { below: 'glass', angle: 60, laser: true }, hide: ['tools'] })).toBeUndefined()
    expect(refused({ set: { under: 'glass' } })).toContain('"below"')
    expect(refused({ set: { below: 'diamond' } })).toContain('"glass"')
    expect(refused({ set: { angle: 90 } })).toContain('0 to 85')
    expect(refused({ hide: ['ruler'] })).toContain('"tools"')
    expect(refused({ name: 'curve-fitting', set: { a: 1 }, goal: { points: 3 } }, maths)).toContain('Leave "set" out')
    expect(refused({ name: 'center-and-variability', set: { data: [3, 4, 4, 16] }, goal: { median: 5 } }, maths)).toContain('1 to 15')
  })
  it('ask for something that can be checked, that is not so yet, and that the learner can change', () => {
    expect(refused({ goal: {} })).toContain('"angle"')
    expect(refused({ goal: { tilt: 45 } })).toContain('"angle"')
    expect(refused({ goal: { angle: 120 } })).toContain('0 to 85')
    expect(refused({ goal: { angle: { from: 60, to: 50 } } })).toContain('span')
    expect(refused({ set: { angle: 45 } })).toContain('nothing to do')
    expect(refused({ goal: { below: 'glass' }, hide: ['materials'] })).toContain('Do not hide it')
  })
  it('say what to do in a few short steps', () => {
    expect(refused({ steps: undefined })).toBeDefined()
    expect(refused({ steps: Array.from({ length: 5 }, () => 'Drag it.') })).toBeDefined()
    expect(refused({ steps: ['Drag it. '.repeat(20)] })).toBeDefined()
  })
  it('are found by the topic of a course, in its own subject only', () => {
    expect(simulationsAbout('science', 'Refraction and lenses').map(([name]) => name)).toEqual(['bending-light', 'geometric-optics'])
    expect(simulationsAbout('maths', 'Systems of two unknowns').map(([name]) => name)).toEqual(['equality-explorer-two-variables'])
    expect(simulationsAbout('coding', 'Loops and light')).toEqual([])
  })
})

describe('a simulation is judged by what stands in it', () => {
  it('is right at the goal and says which way to go anywhere else', () => {
    expect(judged({ x1: 0, y1: 0, slope: 1.5 })).toMatchObject({ outcome: 'right' })
    expect(judged({ x1: 0, y1: 0, slope: 3 })).toMatchObject({ outcome: 'wrong', note: 'The slope is 3 now. It has to be smaller.' })
    expect(judged({ x1: 0, y1: 0, slope: null })).toMatchObject({ outcome: 'wrong', note: 'The slope is not there yet.' })
  })
  it('does not count a try when the simulation did not answer', () => {
    expect(judged({})).toMatchObject({ outcome: 'undecided' })
  })
  it('cannot be passed without a change, and asks for another one after a miss', () => {
    const engine = new LessonEngine([{ id: 'p', kind: 'maths-simulation', input: slope }], courseLessonTypes())
    const at = () => { const { phase, button, canCheck } = engine.read(); return { phase, button, canCheck } }
    expect(at()).toEqual({ phase: 'ask', button: 'Check', canCheck: false })
    engine.send({ type: 'check' })
    expect(at().phase).toBe('ask')
    engine.send({ type: 'answer', value: { now: { x1: 0, y1: 0, slope: 3 }, touched: true } })
    expect(at().canCheck).toBe(true)
    engine.send({ type: 'check' })
    expect(at().phase).toBe('hint')
    engine.send({ type: 'try-again' })
    expect(at().canCheck).toBe(false)
    engine.send({ type: 'answer', value: { now: { x1: 0, y1: 0, slope: 1.5 }, touched: true } })
    engine.send({ type: 'check' })
    expect(at()).toMatchObject({ phase: 'right', button: 'Continue' })
  })
  it('takes an expression in any order and spelling', () => {
    expect(['6+x²+5x', 'x^2 + 5x + 6', '5X + 6 + x^2'].map(tidySum)).toEqual(Array(3).fill('x^2 + 5x + 6'))
    expect(tidySum('(x+2)(x+3)')).toBeNull()
  })
  it('gives a hand the room it needs, and says a goal as a fact', () => {
    const { angle } = ALL_SIMULATIONS['bending-light']!.screens.intro!.set!
    expect([29.2, 30.9, 32].map(now => meets(angle!, 30, now))).toEqual([true, true, false])
    expect(goalInWords(angle!, { from: 30, to: 40 })).toBe('the angle of the laser from the dashed line is from 30° to 40°')
  })
  it('puts right what a small AI sends nearly right', () => {
    const [sent] = tidyPages([{ id: 'a', kind: 'science-simulation', name: 'bending-light', screen: 'intro', hide: ['materials', 'tools', 'wall'], set: { above: 'air', below: 'water', laser: true, angle: 30 }, goal: { above: 'air', laser: true, below: 'glass', angle: 60, 'goes-through': true, 'angle-under': { min: 33, max: 38 } } }]) as { input: SimulationInput }[]
    expect(sent!.input.goal).toEqual({ laser: true, below: 'glass', angle: 60, 'goes-through': true, 'angle-under': { from: 33, to: 38 } })
    expect(sent!.input.hide).toEqual(['tools'])
  })

  /** A screen with one hand, and something that follows from it: the angle the light goes on at. */
  const fake = (turned: number) => {
    const inside = { model: { turned } } as unknown as Inside
    const hand = count(0, 85, 'the angle', ({ model }, to) => { model.turned = to }, { look: ({ model }) => model.turned, near: 1 }) as Thing & { kind: 'number' }
    const under = measured(0, 90, 'the angle under', ({ model }) => Math.asin(Math.sin(model.turned * Math.PI / 180) / 1.5) * 180 / Math.PI, { near: 1 })
    return { inside, hand, under, stands: () => [inside.model.turned, under.look!(inside)] as number[] }
  }
  it('clicks what a hand slides to a whole number, or what follows from it where that is asked', () => {
    const alone = fake(30.4)
    settle(alone.inside, alone.hand, undefined, 0)
    expect(alone.stands()[0]).toBe(30)
    const asked = fake(48.1)
    settle(asked.inside, asked.hand, asked.under, 0)
    expect(asked.stands()[1]).toBeCloseTo(30, 1)
    expect(asked.stands()[0]).toBeCloseTo(48.59, 1)
  })
  it('writes the whole number nearest the real one, not nearest what was rounded before', () => {
    expect(inWholes('19.5°', [30, 19.47])).toBe('19°')
    expect(inWholes('19.5°', [30, 19.52])).toBe('20°')
    expect(inWholes('41.8°', ['glass', true])).toBe('42°')
  })
  it('lets a decimal be typed only where the question has one', () => {
    const { hand, under } = fake(30)
    const screen = { n: 1, title: 'Laser', opens: '', set: { angle: hand }, tells: { under } }
    const asked = (wanted: number) => controlsOfScreen(screen, { name: '', prompt: '', steps: [], goal: { under: wanted } })
    expect(asked(30)).toEqual([])
    expect(asked(25.5)).toEqual([{ name: 'angle', label: 'Angle', unit: '', from: 0, to: 85 }])
    // PhET keeps the points of a line on whole numbers, so a slope of 1.5 is reached by hand.
    expect(controlsOn({ prompt: 'Turn it.', steps: ['Turn it.'], name: 'graphing-lines', screen: 'slope', goal: { slope: 1.5 } })).toEqual([])
    const { 'angle-under': inGlass } = ALL_SIMULATIONS['bending-light']!.screens.tools!.tells!
    expect([25.37, 25.49].map(now => meets(inGlass!, 25.5, now))).toEqual([false, true])
  })
  it('puts what has to change under a drawing that stands alone, because PhET has no buttons there', () => {
    const bench = { name: 'geometric-optics', prompt: 'Where is it?', steps: ['Drag the arrow.'] }
    const named = (goal: SimulationInput['goal'], screen = 'lens') => controlsOn({ ...bench, screen, goal }).map(({ name }) => name)
    expect(named({ magnification: 1 })).toEqual(['distance'])
    expect(named({ 'focal-length': 60 })).toEqual(['focal-length'])
    expect(named({ lens: 'diverging', image: 'virtual' })).toEqual(['lens', 'distance'])
    for (const { screens } of Object.values(ALL_SIMULATIONS)) for (const { stage, set = {} } of Object.values(screens)) for (const held of stage?.held ?? []) expect(set[held]).toMatchObject({ kind: 'number' })
  })
  it('leaves a hand where it is when a whole number is far away', () => {
    const inside = { model: { far: 200 } } as unknown as Inside
    const hand = count(40, 220, 'the distance', ({ model }, to) => { model.far = to }, { look: ({ model }) => model.far, near: 2 }) as Thing & { kind: 'number' }
    settle(inside, hand, measured(0, 20, 'the size', ({ model }) => 80 / (model.far - 80), { near: 0.05 }), 0)
    expect(inside.model.far).toBe(200)
  })
})

describe('a drawing that opens wider', () => {
  const frame = { left: -500, right: 150, top: -110, bottom: 110 }, wide = 370, high = 290
  const inside = ({ scale, x, y }: View, box: Box) => box.left * scale + x >= -0.01 && box.right * scale + x <= wide + 0.01 && box.top * scale + y >= -0.01 && box.bottom * scale + y <= high + 0.01
  const near = { left: -200, right: -50, top: -100, bottom: 100 }, far = { left: -200, right: 400, top: -330, bottom: 330 }
  it('stays as it is while all is in it, and opens just enough when something leaves it, on either side', () => {
    const still = fitted(frame, undefined, wide, high)
    expect(fitted(frame, near, wide, high)).toEqual(still)
    for (const reach of [far, { ...far, left: -900, right: 0 }]) {
      const open = fitted(frame, reach, wide, high)
      expect(open.scale).toBeLessThan(still.scale)
      expect(inside(open, reach) && inside(open, frame)).toBe(true)
    }
  })
  it('opens no wider than it may for an image that is endlessly far, and keeps the frame whole', () => {
    const still = fitted(frame, undefined, wide, high)
    for (const reach of [{ ...far, left: -90000 }, { ...far, right: 90000 }]) {
      const open = fitted(frame, reach, wide, high)
      expect(open.scale).toBeCloseTo(still.scale / WIDEST)
      expect(inside(open, frame)).toBe(true)
    }
  })
  it('leaves what is held under the finger, and never comes closer in the hand', () => {
    const at = fitted(frame, undefined, wide, high), grip = { x: -120, y: 0 }
    const open = widened(at, grip, far, 0.05, wide, high)
    expect(open.scale).toBeLessThan(at.scale)
    expect(inside(open, far)).toBe(true)
    expect([open.scale * grip.x + open.x, open.scale * grip.y + open.y].map(Math.round)).toEqual([at.scale * grip.x + at.x, at.scale * grip.y + at.y].map(Math.round))
    expect(widened(open, grip, near, 0.05, wide, high).scale).toBe(open.scale)
  })
})

describe('an equation that is balanced', () => {
  const type = courseLessonTypes().get('science-simulation')!
  const input = (set: object, goal: object = { lowest: true }) => ({ prompt: 'Balance the equation.', name: 'balancing-chemical-equations', steps: ['Use the smallest whole numbers.'], set, goal })
  const ethane = 'C2H6 + O2 -> CO2 + H2O'
  const judged = (reaction: string, [first, second, third, fourth = null]: (number | null)[], is: object) =>
    type.question!.judge(input({ reaction }) as never, { now: { reaction, first, second, third, fourth, balanced: false, lowest: false, ...is }, touched: true } as never)
  it('takes any reaction of the list, and the three from before by their names', () => {
    for (const reaction of ['ammonia', 'water', 'methane', ethane, 'C2H5OH + O2 -> CO2 + H2O']) expect(type.input.safeParse(input({ reaction })).success, reaction).toBe(true)
    expect(type.input.safeParse(input({ reaction: 'ammonia', numbers: [1, 1, 1] }, { balanced: true })).success).toBe(true)
    expect(type.input.safeParse(input({ reaction: 'Fe + O2 -> Fe2O3' })).success).toBe(false)
  })
  it('names the first atom that is not even, and never a number that balances it', () => {
    expect(judged(ethane, [1, 1, 1, 1], {})).toMatchObject({ outcome: 'wrong', note: 'There are 2 carbon atoms on the left and 1 on the right.' })
    expect(judged(ethane, [1, 1, 2, 3], {})).toMatchObject({ note: 'There are 2 oxygen atoms on the left and 7 on the right.' })
    expect(judged('ammonia', [1, 1, 2], {})).toMatchObject({ note: 'There are 2 hydrogen atoms on the left and 6 on the right.' })
    expect(judged('C + O2 -> CO', [1, 1, 2], {})).toMatchObject({ note: 'There is 1 carbon atom on the left and 2 on the right.' })
    expect(judged('ammonia', [0, 0, 0], {})).toMatchObject({ note: 'A reaction needs at least one of each.' })
    expect(judged('ammonia', [2, 6, 4], { balanced: true })).toMatchObject({ note: 'It is balanced, and smaller whole numbers do it too.' })
    expect(judged('ammonia', [1, 3, 2], { balanced: true, lowest: true })).toEqual({ outcome: 'right' })
  })
  it('has the numbers in the equation under the picture, and no other control', () => {
    const page = input({ reaction: ethane }) as unknown as SimulationInput
    expect(controlsOn(page)).toEqual([])
    expect(lineOn(page)!.map(part => ('sign' in part ? part.sign : `${part.joined ? '+ ' : ''}${part.formula}`))).toEqual(['C2H6', '+ O2', '→', 'CO2', '+ H2O'])
    expect(lineOn(input({}) as unknown as SimulationInput)).toHaveLength(4)
  })
})

describe('a liquid that is made weaker with water', () => {
  const type = courseLessonTypes().get('science-simulation')!
  const input = (set: object, goal: object) => ({ prompt: 'How much water brings it to pH 2?', name: 'ph-scale', steps: ['It starts at pH 1.'], set, goal }) as unknown as SimulationInput
  const acid = { liquid: 'battery acid', amount: 100 }
  const names = (set: object, goal: object) => controlsOn(input(set, goal)).map(({ name }) => name)
  it('has the water under the picture, and the liquids only where water cannot do it', () => {
    expect(names(acid, { ph: 2 })).toEqual(['water'])
    expect(names({ liquid: 'drain cleaner', amount: 100 }, { ph: 12 })).toEqual(['water'])
    expect(names(acid, { ph: 3 })).toEqual(['liquid', 'water'])
    expect(names({ liquid: 'water' }, { ph: { from: 3, to: 4 } })).toEqual(['liquid', 'water'])
    expect(names({}, { ph: 3.5 })).toEqual(['liquid', 'water'])
    expect(names({}, { liquid: 'coffee' })).toEqual(['liquid', 'water'])
  })
  it('says what the water made of it, and does not take 1000 mL of water for 1000 mL in all', () => {
    const judge = (now: Record<string, number | null>) => type.question!.judge(input(acid, { ph: 2 }) as never, { now, touched: true } as never)
    expect(judge({ ph: 2.0414, volume: 1.1 })).toMatchObject({ outcome: 'wrong', note: 'That makes 1100 mL in all, and its pH is 2.04.' })
    expect(judge({ ph: 1.9999961, volume: 1 })).toEqual({ outcome: 'right' })
  })
  it('opens the pages from before, which name only the liquid', () => {
    for (const goal of [{ ph: 3.5 }, { volume: 1 }, { liquid: 'coffee' }]) expect(type.input.safeParse(input({ liquid: 'water' }, goal)).success).toBe(true)
  })
})

describe('the angle where no light gets out', () => {
  const type = courseLessonTypes().get('science-simulation')!
  const input = (set: object) => ({ prompt: 'What is the first whole angle that lets no light out?', name: 'bending-light', screen: 'tools', steps: ['Glass has an index of refraction of 1.5.'], set, goal: { limit: true } }) as unknown as SimulationInput
  it('can be asked for from a slower material into a faster one, and nowhere else', () => {
    for (const set of [{ above: 'glass', below: 'air' }, { above: 'glass', below: 'water' }, { above: 'water', below: 'air' }]) expect(type.input.safeParse(input(set)).success, JSON.stringify(set)).toBe(true)
    for (const set of [{}, { above: 'air', below: 'glass' }, { above: 'glass' }, { above: 'glass', below: 'glass' }, { above: 'water', below: 'glass' }]) {
      const { error } = type.input.safeParse(input(set))
      expect(error?.issues[0]?.message, JSON.stringify(set)).toContain('Set "above" to "glass"')
    }
  })
  it('has the angle under the picture, and says what the light did', () => {
    const page = input({ above: 'glass', below: 'air' })
    expect(controlsOn(page)).toMatchObject([{ name: 'angle', label: "The laser's angle" }])
    const judge = (now: object) => type.question!.judge(page as never, { now: { below: 'air', ...now }, touched: true } as never)
    expect(judge({ angle: 35, 'angle-under': 59.35, 'goes-through': true, limit: false })).toMatchObject({ outcome: 'wrong', note: 'At 35° light still gets out, at 59° in the air.' })
    expect(judge({ angle: 50, 'angle-under': null, 'goes-through': false, limit: false })).toMatchObject({ note: 'No light gets out at 50°, and none at 49° either.' })
    expect(judge({ angle: 42, 'angle-under': null, 'goes-through': false, limit: true })).toEqual({ outcome: 'right' })
  })
})

describe('a page saved before the drawing stood alone', () => {
  const at = (page: object) => simulationAt({ prompt: 'Find it.', steps: ['Look.'], goal: {}, ...page } as never)!
  const opens = (page: object) => (at(page).whole ? 'whole' : at(page).screen.stage ? 'drawing' : 'PhET')
  it('opens PhET\'s whole screen when its words name something that is only there', () => {
    for (const page of [
      { name: 'geometric-optics', steps: ['Measure the image with the ruler.'] },
      { name: 'geometric-optics', steps: ['Drag the pencil to the left.'] },
      { name: 'geometric-optics', screen: 'mirror', hint: 'Make the radius of curvature smaller.' },
      { name: 'bending-light', steps: ['Press the red button.'] },
      { name: 'bending-light', screen: 'tools', why: 'The Wave view shows it.' },
      { name: 'balancing-chemical-equations', steps: ['Open the Tools menu and choose the bar charts.'] },
      { name: 'balancing-chemical-equations', steps: ['Choose Separate Water.'] },
      { name: 'ph-scale', steps: ['Open the water tap.'] },
      { name: 'ph-scale', goal: { volume: 0.3 } },
    ]) expect(opens(page), JSON.stringify(page)).toBe('whole')
  })
  it('opens the drawing when its words are true of it', () => {
    for (const page of [
      { name: 'geometric-optics', steps: ['Start at 2F.', 'A curved lens bends the light.'] },
      { name: 'geometric-optics', set: { object: 'pencil' }, steps: ['Drag the pencil to the left.'] },
      { name: 'geometric-optics', screen: 'mirror', steps: ['Drag the pencil to the left.'] },
      { name: 'bending-light', hint: 'Light is a wave, and it slows down in glass.' },
      { name: 'balancing-chemical-equations', steps: ['Balance the equation that makes ammonia.'] },
      { name: 'ph-scale', steps: ['Drain cleaner has a pH of 13, and tap water 7.'] },
      { name: 'ph-scale', set: { amount: 100 }, goal: { volume: 0.3 } },
    ]) expect(opens(page), JSON.stringify(page)).toBe('drawing')
    expect(opens({ name: 'bending-light', screen: 'prisms', steps: ['Take the ruler.'] })).toBe('PhET')
  })
  it('has nothing of ours set before it or standing under it', () => {
    const page = { prompt: 'Make it smaller.', name: 'geometric-optics', steps: ['Take the ruler.'], goal: { distance: 100 } } as unknown as SimulationInput
    expect(simulationAt(page)!.screen.starts).toBeUndefined()
    expect(controlsOn(page)).toEqual([])
  })
})
