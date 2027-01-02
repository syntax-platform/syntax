import { describe, expect, it } from 'vitest'
import { pageAloud, saidOf } from '../src/aloud.js'
import { applyOps, checkCourse, craftProblems, craftProblemsAdded, newCourse, upgradeCourse, voiceInOps, voiceMended, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { tidyPages } from '../src/plan.js'
import { planeNames, plotInputShape } from '../src/lesson-types/plot.js'
import { partsOn, pointsTo } from '../src/point.js'
import { sayFault } from '../src/say-checks.js'

const types = courseLessonTypes()
const spoken = (page: PageDoc) => pageAloud(page).map(one => saidOf(one).replace(/\n/g, ' '))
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

describe('what is said when a page opens', () => {
  it('is the line written for it, with what it points at, and nothing that is printed', () => {
    expect(spoken(code({ say: 'Same loop. What comes out this time?', point: 'line 4' }))).toEqual(['Same loop.', 'What comes out this time?'])
    expect(pageAloud(code({ say: 'Same loop.', point: 'line 4' }))).toMatchObject([{ extra: true, point: 'line 4', rest: 0 }])
  })
  it('is nothing on a page from before there was one, but for the first sentence where nothing is asked', () => {
    expect(spoken(code())).toEqual([])
    expect(spoken(told())).toEqual(['You want x alone.'])
  })
})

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

describe('the line of a new page', () => {
  const fault = (say?: string, page = code) => sayFault(page({ ...(say ? { say } : {}) }))?.code
  it('has to be there, short, and not the page read out', () => {
    expect(fault()).toBe('say-missing')
    expect(fault('Same loop, and one more number in the list. What does it print now?')).toBeUndefined()
    expect(fault('word '.repeat(21))).toBe('say-long')
    expect(fault('What does print(total) show?')).toBe('say-reads-page')
  })
  it('may use the words of the page in its own order', () => {
    const line = (say: string) => sayFault({ ...graph, say, input: { ...graph.input as object, prompt: 'Make the line steeper.' } })
    expect(line('Drag the line down until it is steeper.')).toBeNull()
    expect(line('Now make that same line steeper.')).toBeNull()
  })
  it('may tell more where nothing is asked, in the words of the page', () => {
    expect(fault(`You want x alone. Take 3 from both sides. ${'And so on. '.repeat(10)}`, told)).toBeUndefined()
    expect(fault('word '.repeat(46), told)).toBe('say-long')
  })
  it('never guesses what they know or how hard it is, and lets the same words through in a plain sense', () => {
    for (const say of ['You know this one. Add them up.', 'This one is easy, so try it alone.', 'Just add the next number.', 'Now it is a simple sum.', 'Remember the loop from before.', 'You already met this list.', 'Of course it goes round again.']) expect(fault(say), say).toBe('say-judges')
    for (const say of ['Look at the line you just drew.', 'The point sits just above 3.', 'Now find the simple interest for a year.', 'How do you know it stops?', 'The name will remember this number.', 'This list has the same start.']) expect(fault(say), say).toBeUndefined()
    expect(fault('It is easy.', told)).toBe('say-judges')
  })
  it('never says the answer, and may name the choices', () => {
    expect(fault('It adds both, so it prints 5.')).toBe('say-answer')
    expect(fault('Is it 5 or 3 this time?')).toBeUndefined()
  })
  it('stops a new page without one, and no edit of an old page', () => {
    const codes = (problems: { at: string; code?: string }[]) => problems.filter(({ code }) => code?.startsWith('say-')).map(({ at, code }) => `${at} ${code}`)
    expect(codes(craftProblems(courseOf(code()), types))).toEqual(['lessons[0].pages[0].say say-missing'])
    const old = courseOf(code()), edited = courseOf({ ...code(), task: 'Look' })
    expect(codes(craftProblemsAdded(old, edited, types))).toEqual([])
    expect(codes(craftProblemsAdded(old, courseOf(code(), { ...code(), id: 'new' }), types))).toEqual(['lessons[0].pages[1].say say-missing'])
    expect(codes(craftProblemsAdded(courseOf(code({ say: 'Same loop. What now?' })), old, types))).toEqual(['lessons[0].pages[0].say say-missing'])
  })
})

describe('what an AI sends', () => {
  it('is read as it was meant', () => {
    const { page, notes } = voiceMended({ ...code(), say: [' Same loop.', 'What now?'], point: ' line 4 ', help: 'How often does it go round?' })
    expect(page).toMatchObject({ say: 'Same loop. What now?', point: 'line 4', help: { ask: 'How often does it go round?' } })
    expect(notes).toEqual([])
    expect(voiceMended({ ...code(), help: { question: 'How often?', point: 'line 2' } }).page.help).toEqual({ ask: 'How often?', point: 'line 2' })
    for (const sent of [{ kind: 'text', body: 'Hi there.', say: 'Look.' }, { kind: 'text', input: { body: 'Hi there.', say: 'Look.' } }]) expect(tidyPages([sent])).toMatchObject([{ input: { body: 'Hi there.' }, say: 'Look.' }])
  })
  it('loses a point and a help that do not fit, never the page, and hears what stands there', () => {
    const mended = (more: object, page = code) => { const { page: { say, point, help }, notes } = voiceMended({ ...page(), say: 'What now?', ...more }); return [{ say, point, help }, notes.length] }
    expect(mended({ point: 'line 9' })).toEqual([{ say: 'What now?' }, 1])
    expect(mended({ help: { ask: 'Add them up.' } })).toEqual([{ say: 'What now?' }, 1])
    expect(mended({ help: { ask: 'How many? And which?' } })).toEqual([{ say: 'What now?' }, 1])
    expect(mended({ help: { ask: 'Is it not 5?' } })).toEqual([{ say: 'What now?' }, 1])
    expect(mended({ help: { ask: 'How often?', point: 'line 9' } })).toEqual([{ say: 'What now?', help: { ask: 'How often?' } }, 1])
    expect(mended({ help: { ask: 'How often?' } }, told)).toEqual([{ say: 'What now?' }, 1])
    expect(voiceMended({ ...code(), say: 'What now?', point: 'totl += n' }).notes[0]).toMatch(/The closest is "total \+= n"/)
  })
  it('is kept whole by an edit and its undo, and fitted when the words of the page change', () => {
    const course = courseOf(told({ say: 'One step.', point: '3x = 9' }))
    const set = (args: object) => [{ op: 'page.set', args: { lessonId: 'one', pageId: 'balance', ...args } }]
    const done = applyOps(course, set({ say: 'Other.', point: null }), types)
    if (!done.ok) throw new Error(done.fix)
    expect(done.course.lessons[0]!.pages[0]).toMatchObject({ say: 'Other.' })
    expect(done.course.lessons[0]!.pages[0]!.point).toBeUndefined()
    expect(applyOps(done.course, [done.undo], types)).toMatchObject({ ok: true, course })
    expect(voiceInOps(course, set({ input: { body: 'Nothing is the same.' } }))).toMatchObject({ calls: [{ args: { point: null } }], notes: [expect.stringMatching(/^balance: "point" was left out/)] })
    expect(voiceInOps(course, set({ task: 'Read' }))).toEqual({ calls: set({ task: 'Read' }), notes: [] })
    expect(voiceInOps(course, 'nothing')).toEqual({ calls: 'nothing', notes: [] })
  })
})

describe('a course from before', () => {
  it('opens whatever it points at, with a warning at the place', () => {
    const checked = checkCourse(courseOf(code({ say: 'Look.', point: 'line 9', help: { ask: 'No question.' } })), types)
    expect(checked.ok).toBe(true)
    expect(checked.warnings.map(({ at, code }) => [at, code])).toEqual([['lessons[0].pages[0].point', 'point-not-there'], ['lessons[0].pages[0].help', 'help-wrong']])
  })
  it('opens with the lines of the robot that read pages out, and without them', () => {
    const { input } = upgradeCourse(courseOf({ ...told(), aloud: [{ when: 'opened', say: 'Long.' }] } as PageDoc))
    expect(checkCourse(input, types)).toMatchObject({ ok: true, course: courseOf(told()) })
  })
})

describe('a part of the picture to press', () => {
  const graph = (more: object = {}) => ({
    id: 'g', kind: 'choose-one', say: 'Two lines this time.',
    before: [{ plot: { curves: [{ name: 'f', formula: '2x' }, { name: 'g', formula: '1' }], points: [{ name: 'A', x: 1, y: 2 }] } }],
    input: { prompt: 'How steep is it?', choices: [{ id: 'a', label: '2' }, { id: 'b', label: '9', hint: 'Count again.' }], answer: 'a', why: 'Up two each step.' }, ...more,
  }) as never
  const ask = 'Which one goes up each step?'
  const helped = (pick: unknown, page: (more: object) => never = graph, more: object = {}) => { const { page: { help }, notes } = voiceMended(page({ help: { ask, pick, ...more } }) as { help?: unknown }); return [help, notes.join()] as const }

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
    expect(helped(pick, graph, { point: 'graph' })).toEqual([{ ask, pick }, ''])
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
    expect(help).toEqual({ ask })
    expect(note).toMatch(why)
  })
})
