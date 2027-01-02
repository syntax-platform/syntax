import { describe, expect, it } from 'vitest'
import { applyOps, checkCourse, helpInOps, helpMended, newCourse, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { tidyPages } from '../src/plan.js'
import { planeNames, plotInputShape } from '../src/lesson-types/plot.js'
import { partsOn, pointsTo } from '../src/point.js'

const types = courseLessonTypes()
const told = (more: Partial<PageDoc> = {}): PageDoc => ({
  id: 'balance', kind: 'text', ...more,
  input: { title: 'Keep It Level', body: 'You want $x$ alone. Take 3 from both sides.\n\n$3x + 3 = 12$\n$3x = 9$\n\nNow share both sides by 3.' },
})
const graph: PageDoc = { id: 'line', kind: 'plot', input: { prompt: 'Move the line through (2, 3).', x: { min: -5, max: 5 }, y: { min: -5, max: 5 }, curves: [], why: 'It goes there.' } }
const code = (more: Partial<PageDoc> = {}): PageDoc => ({
  id: 'loop', kind: 'choose-one', before: [{ figure: { type: 'code', language: 'python', code: 'total = 0\nfor n in [2, 3]:\n    total += n\nprint(total)' } }], ...more,
  input: { prompt: 'What does `print(total)` show?', choices: [{ id: 'a', label: '5' }, { id: 'b', label: '3' }], answer: 'a', why: 'It adds both.' },
})
const courseOf = (...pages: PageDoc[]) => ({ ...newCourse('scales', 'Scales'), lessons: [{ id: 'one', name: 'One', pages }] })

describe('what it points at', () => {
  it('is found in words, code, a line, a place and a picture', () => {
    expect(pointsTo(told(), '“3x + 3 = 12” ')).toEqual({ on: 'words', words: '3x + 3 = 12' })
    expect(pointsTo(code(), 'line 3')).toEqual({ on: 'line', line: 3, code: '    total += n' })
    expect(pointsTo(code(), '`total+=n`')).toEqual({ on: 'code', code: 'total+=n' })
    expect(pointsTo(graph, '(2, 5)')).toEqual({ on: 'place', x: 2, y: 5 })
    expect(pointsTo(graph, 'the graph')).toEqual({ on: 'graph' })
    expect(pointsTo(told(), 'graph')).toBeNull()
    expect(pointsTo(code(), 'line 9')).toBeNull()
    expect(pointsTo(graph, '(2, 50)')).toBeNull()
  })
})

describe('the help an AI sends', () => {
  it('is read as it was meant', () => {
    expect(helpMended({ ...code(), help: 'Start with 0, and add 2.' })).toMatchObject({ page: { help: { step: 'Start with 0, and add 2.' } }, notes: [] })
    expect(helpMended({ ...code(), help: { text: 'Start with 0.', point: ' line 2 ' } }).page.help).toEqual({ step: 'Start with 0.', point: 'line 2' })
    for (const sent of [{ kind: 'keypad', prompt: 'How many?', sameAs: '3', help: 'Count.' }, { kind: 'keypad', input: { prompt: 'How many?', sameAs: '3', help: 'Count.' } }]) expect(tidyPages([sent])).toMatchObject([{ input: { prompt: 'How many?' }, help: 'Count.' }])
  })
  it('is left out where it does not fit, never the page, and says what stands there', () => {
    const mended = (help: object, page = code) => { const { page: { help: kept }, notes } = helpMended({ ...page(), help }); return [kept, notes.length] }
    expect(mended({ step: 'Is it not 5?' })).toEqual([undefined, 1])
    expect(mended({ step: 'Add the first.', point: 'line 9' })).toEqual([{ step: 'Add the first.' }, 1])
    expect(mended({ step: 'Add the first.' }, told)).toEqual([undefined, 1])
    expect(helpMended({ ...code(), help: { step: 'Add the first.', point: 'totl += n' } }).notes[0]).toMatch(/The closest is "total \+= n"/)
  })
  it('is kept whole by an edit and its undo, and fitted when the words of the page change', () => {
    const course = courseOf(code({ help: { step: 'Add the first.', point: 'line 3' } }))
    const set = (args: object) => [{ op: 'page.set', args: { lessonId: 'one', pageId: 'loop', ...args } }]
    const done = applyOps(course, set({ help: null }), types)
    if (!done.ok) throw new Error(done.fix)
    expect(done.course.lessons[0]!.pages[0]!.help).toBeUndefined()
    expect(applyOps(done.course, [done.undo], types)).toMatchObject({ ok: true, course })
    expect(helpInOps(course, set({ before: null }))).toMatchObject({ calls: [{ args: { help: { step: 'Add the first.' } } }], notes: [expect.stringMatching(/^loop: "help.point" was left out/)] })
    for (const args of [{ task: 'Read' }, { help: null }]) expect(helpInOps(course, set(args))).toEqual({ calls: set(args), notes: [] })
    expect(helpInOps(course, 'nothing')).toEqual({ calls: 'nothing', notes: [] })
  })
  it('opens in a course whatever it points at, with a warning at the place', () => {
    const checked = checkCourse(courseOf(code({ help: { step: 'Add the first.', point: 'line 9' } })), types)
    expect([checked.ok, checked.warnings.map(({ at, code }) => [at, code])]).toEqual([true, [['lessons[0].pages[0].help.point', 'point-not-there']]])
  })
})

describe('a part of the picture to press', () => {
  const graph = (more: object = {}) => ({
    id: 'g', kind: 'choose-one',
    before: [{ plot: { curves: [{ name: 'f', formula: '2x' }, { name: 'g', formula: '1' }], points: [{ name: 'A', x: 1, y: 2 }] } }],
    input: { prompt: 'How steep is it?', choices: [{ id: 'a', label: '2' }, { id: 'b', label: '9', hint: 'Count again.' }], answer: 'a', why: 'Up two each step.' }, ...more,
  }) as never
  const step = 'Which one goes up each step?'
  const helped = (pick: unknown, page: (more: object) => never = graph, more: object = {}) => { const { page: { help }, notes } = helpMended(page({ help: { step, pick, ...more } }) as { help?: unknown }); return [help, notes.join()] as const }

  it('knows the parts of a graph by what people call them', () => {
    expect(partsOn(graph())).toEqual(['blue line', 'orange line', 'A', 'x axis', 'y axis'])
    expect(pointsTo(graph(), 'the blue line')).toEqual({ on: 'part', name: 'blue line' })
  })
  it('tells two parts with one name apart, and leaves out what is not drawn yet', () => {
    const plot = plotInputShape.parse({ prompt: '?', curves: [{ name: 'f', formula: 'x', label: 'A' }, { name: 'g', formula: '2x', after: true }], points: [{ name: 'A', x: 1, y: 2 }], sliders: [{ name: 'm', label: 'Slope', min: 0, max: 2, step: 1, start: 1 }], axes: false })
    expect(planeNames(plot)).toEqual({ curves: ['line A', null], points: ['point A'], sliders: ['Slope'], shapes: [], across: null, up: null })
  })
  it('keeps parts that fit, and no point beside them', () => {
    const pick = [{ on: 'blue line' }, { on: 'orange line', say: 'That one stays level.' }]
    expect(helped(pick, graph, { point: 'graph' })).toEqual([{ step, pick }, ''])
    expect(helped([{ on: 'line 1' }, { on: 'line 2', say: 'That one adds.' }], code)[0]).toMatchObject({ pick: [{ on: 'line 1' }, { on: 'line 2' }] })
  })
  it.each([
    ['one part', [{ on: 'blue line' }], /2 to 4/],
    ['two right ones', [{ on: 'blue line' }, { on: 'x axis' }], /2 have none/],
    ['no right one', [{ on: 'blue line', say: 'No.' }, { on: 'x axis', say: 'No.' }], /all have one/],
    ['a part that is not there', [{ on: 'green line' }, { on: 'x axis', say: 'No.' }], /There is "blue line", "orange line", "A"/],
    ['the same part twice', [{ on: 'blue line' }, { on: 'the blue line', say: 'No.' }], /same part/],
    ['words of the page', [{ on: 'How steep' }, { on: 'x axis', say: 'No.' }], /no part to press/],
    ['a long reply', [{ on: 'blue line' }, { on: 'x axis', say: 'This one is the axis and it never goes up at all, so look at the others.' }], /12 words/],
  ])('leaves out %s, and still asks', (_, pick, why) => {
    const [help, note] = helped(pick)
    expect(help).toEqual({ step })
    expect(note).toMatch(why)
  })
})
