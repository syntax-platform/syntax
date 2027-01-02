import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { z } from 'zod'
import { checkCourse, LessonEngine, pageSignature, upgradeCourse, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { pieces } from '../src/parts/core/text.js'

const lessonTypes = courseLessonTypes()
const example = (kind: string): PageDoc => ({ id: kind, kind, input: lessonTypes.get(kind)!.example })
const choice = example('choose-one')
const text = example('text')
const wrong = {
  'choose-one': 'two', 'choose-many': ['three'], 'put-in-order': ['rise', 'warm', 'cool', 'fall'],
  'match-pairs': { one: 'one', half: 'two', two: 'half' },
  'fill-gaps': ['t1', 't3'],
  'change-and-see': { meal: 40, tip: 10, delivery: true },
  'solve-clues': ['Zinc', 'Magnesium', 'Iron', 'Copper'],
  plot: { m: 1, b: 0, 'P.x': 2, 'P.y': 3 },
  keypad: { entry: ['3', '0'], cursor: { path: [], at: 2 }, tried: [] },
  'build-from-tiles': { spaces: ['t1', 't2'], tried: [] },
}

function solution(page: PageDoc) {
  const q = page.input as Record<string, any>
  switch (page.kind) {
    case 'choose-one': return q.answer
    case 'choose-many': return q.answers
    case 'put-in-order': return q.items.map((i: { id: string }) => i.id)
    case 'match-pairs': return Object.fromEntries(q.pairs.map((i: { id: string }) => [i.id, i.id]))
    default: {
      const rules = lessonTypes.get(page.kind)!.question!
      return rules.reveal!(q, rules.begin(q))
    }
  }
}

it.each(Object.entries(wrong))('%s refuses incomplete work, hints and accepts a correction', (kind, value) => {
  const engine = new LessonEngine([example(kind)], lessonTypes)
  expect(engine.send({ type: 'check' })).toMatchObject({ phase: 'ask', misses: 0, note: expect.any(String) })
  expect(engine.read().note).toBeTruthy()
  engine.send({ type: 'answer', value })
  expect(engine.send({ type: 'check' })).toMatchObject({ phase: 'hint', misses: 1 })
  if (kind === 'choose-one') expect(engine.read().note).toContain('Divide the 2')
  const retry = engine.send({ type: 'try-again' })
  if (kind === 'match-pairs') expect(retry.answer).toEqual({ one: 'one' })
  if (kind === 'fill-gaps') expect(retry.answer).toEqual([null, 't3'])
  engine.send({ type: 'answer', value: solution(retry.page!) })
  expect(engine.send({ type: 'check' }).phase).toBe('right')
  expect(engine.send({ type: 'continue' })).toMatchObject({ phase: 'done', firstRight: [] })
})

it('practises a third miss after the rest, with a clean answer and no first try credit', () => {
  const e = new LessonEngine([choice, text], lessonTypes)
  for (let i = 1; i <= 3; i++) {
    e.send({ type: 'answer', value: 'two' })
    expect(e.send({ type: 'check' }).misses).toBe(i)
    if (i < 3) e.send({ type: 'try-again' })
  }
  expect(e.read()).toMatchObject({ phase: 'reveal', rightWords: '1/2' })
  expect(e.send({ type: 'continue' }).phase).toBe('read')
  expect(e.send({ type: 'continue' })).toMatchObject({ repeat: true, answer: '', canCheck: false })
  e.send({ type: 'answer', value: 'half' })
  expect(e.send({ type: 'check' }).firstRight).toEqual([])
  expect(e.send({ type: 'restart' })).toMatchObject({ repeat: false, misses: 0, mastered: [] })
})

it('keeps solved and interrupted pages after edits and stops the clock between sessions', () => {
  let now = 10
  const pad = example('keypad')
  const e = new LessonEngine([text, choice, pad], lessonTypes, { now: () => now })
  e.send({ type: 'continue' })
  e.send({ type: 'answer', value: 'half' })
  e.send({ type: 'check' })
  e.send({ type: 'continue' })
  e.send({ type: 'act', call: { action: 'write', text: '21' } })
  now = 42
  const saved = JSON.parse(JSON.stringify(e.save()))
  now = 99999
  const resumed = new LessonEngine([{ ...text, input: { body: 'New' } }, pad, choice], lessonTypes, { saved, now: () => now })
  expect(resumed.read()).toMatchObject({ phase: 'read', spent: 32, mastered: [choice.id] })
  expect(resumed.send({ type: 'continue' }).answer).toEqual(e.read().answer)
  resumed.send({ type: 'act', call: { action: 'press', key: '6' } })
  resumed.send({ type: 'check' })
  expect(resumed.send({ type: 'continue' }).phase).toBe('done')
})

it('ignores broken versions, cursors, invented passes and bad answers', () => {
  const pages = [example('keypad')]
  const good = new LessonEngine(pages, lessonTypes).save()
  const visit = good.visits.keypad!
  for (const saved of [1, [], {}, { ...good, version: 3 }, ...[
    { answer: { ...visit.answer as object, cursor: { path: [7, 0], at: 0 } } },
    { phase: 'passed' }, { misses: -1 }, { answer: null },
  ].map(change => ({ ...good, visits: { keypad: { ...visit, ...change } } }))]) {
    const player = new LessonEngine(pages, lessonTypes, { saved })
    expect(player.read()).toMatchObject({ phase: 'ask', canCheck: false, misses: 0 })
    expect(player.notices.length).toBeGreaterThan(0)
  }
})

it('adds a kind of its own, including a free undecided check', () => {
  const registry = courseLessonTypes().register({
    kind: 'coin', name: 'Coin', purpose: 'Pick a side.', task: 'Pick', example: true, input: z.boolean(), advice: [],
    question: {
      answer: z.string(), begin: () => '', canCheck: (_, a) => !!a,
      judge: (_, a) => a === '?' ? { outcome: 'undecided', note: 'Use heads or tails.' } :
        { outcome: a === 'heads' ? 'right' : 'wrong' },
      rightWords: () => 'heads', why: () => 'The face is up.',
    },
  })
  const e = new LessonEngine([{ id: 'flip', kind: 'coin', input: true }], registry, { drawable: kind => kind === 'coin' })
  e.send({ type: 'answer', value: '?' })
  expect(e.send({ type: 'check' })).toMatchObject({ misses: 0, note: 'Use heads or tails.' })
  e.send({ type: 'answer', value: 'heads' })
  expect(e.send({ type: 'check' }).firstRight).toEqual(['flip'])
})

it('plays random lessons across reloads to completion', () => {
  let seed = 47
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32
  for (let n = 0; n < 50; n++) {
    const pages = Array.from({ length: 8 }, (_, i) => ({ ...choice, id: String(i) }))
    let e = new LessonEngine(pages, lessonTypes)
    for (let step = 0; step < 500 && e.read().phase !== 'done'; step++) {
      if (random() < 0.2) e = new LessonEngine(pages, lessonTypes, { saved: e.save() })
      if (e.read().phase === 'ask') {
        e.send({ type: 'answer', value: ['half', 'two', 'four'][Math.floor(random() * 3)] })
        e.send({ type: 'check' })
      } else e.send({ type: e.read().phase === 'hint' ? 'try-again' : 'continue' })
    }
    expect(e.read().phase).toBe('done')
    expect(new Set(e.read().mastered).size).toBe(8)
  }
})

it('opens, round trips and plays every supplied lesson', () => {
  const dir = new URL('../../../courses/', import.meta.url)
  const files = readdirSync(dir).filter(file => file.endsWith('.syntax'))
  expect(files.length).toBeGreaterThanOrEqual(8)
  for (const file of files) {
    const raw = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
    const checked = checkCourse(upgradeCourse(raw).input, lessonTypes)
    if (!checked.ok) throw Error(JSON.stringify(checked.problems))
    expect(checkCourse(JSON.parse(JSON.stringify(checked.course)), lessonTypes)).toEqual(checked)
    for (const lesson of checked.course.lessons) {
      const e = new LessonEngine(lesson.pages, lessonTypes)
      expect(e.skipped).toEqual([])
      for (const page of lesson.pages) {
        const s = e.read()
        expect(s.page?.id).toBe(page.id)
        if (s.phase === 'ask') {
          e.send({ type: 'answer', value: solution(s.page!) })
          expect(e.send({ type: 'check' }).phase, file + '/' + lesson.id + '/' + page.id).toBe('right')
        }
        e.send({ type: 'continue' })
      }
      expect(e.read().phase).toBe('done')
    }
  }
})

it('reads bold words, maths and defined terms out of a line', () => {
  expect(pieces('**rise** $x$ [[run|across]]').map(p => p.kind)).toEqual(['bold', 'words', 'maths', 'words', 'term'])
})

it('stresses a word between single stars, and leaves sums alone', () => {
  const read = (text: string) => pieces(text).map(({ kind, body }) => `${kind}:${body}`)
  expect(read('It means *out of 100*.')).toEqual(['words:It means ', 'stress:out of 100', 'words:.'])
  for (const sum of ['2 * 3 * 4', '2*3*4', 'a*b* c', '* before -. Work out 3 * 4']) expect(read(sum)).toEqual([`words:${sum}`])
})

it('rejects an empty answer key with a repair command', () => {
  const pad = example('keypad')
  const page = { ...pad, input: { ...pad.input as object, worked: {} } }
  const result = checkCourse({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C',
    lessons: [{ id: 'l', name: 'L', pages: [page] }] }, lessonTypes)
  expect(result.problems[0]?.at).toContain('input.worked')
  expect(result.problems[0]?.message).toContain('syntax-course work')
})

it('looks ahead to the page that Continue shows, and stays where it is', () => {
  const page = (id: string): PageDoc => ({ id, kind: 'choose-one', input: { prompt: id, choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a', why: 'It is.' } })
  const lesson = new LessonEngine([page('one'), page('two')], courseLessonTypes(), { now: () => 1000 })
  const steps = [{ type: 'answer', value: 'a' }, { type: 'check' }, { type: 'continue' }, { type: 'show-answer' }, { type: 'continue' }, { type: 'answer', value: 'a' }, { type: 'check' }, { type: 'continue' }] as const
  for (const step of steps) {
    const before = [lesson.read(), lesson.save()]
    const ahead = lesson.ahead()
    expect([lesson.read(), lesson.save()]).toEqual(before)
    const next = lesson.send(step)
    if (step.type === 'continue') expect(ahead).toEqual(next)
  }
  expect(lesson.read().phase).toBe('done')
})

it('keeps the good pages when one saved page is damaged', () => {
  const second = { ...choice, id: 'second' }
  const e = new LessonEngine([choice, second], lessonTypes)
  e.send({ type: 'answer', value: 'half' })
  e.send({ type: 'check' })
  const save = { ...e.save(), visits: { ...e.save().visits, second: { phase: 'nonsense' } } }
  const back = new LessonEngine([choice, second], lessonTypes, { saved: save })
  expect(back.read()).toMatchObject({ phase: 'right', mastered: ['choose-one'] })
  expect(back.notices).toHaveLength(1)
})

it('keeps a place when a page gains hints, and says the new one', () => {
  const { choices, hint: _, ...input } = choice.input as { choices: { id: string; label: string; hint?: string }[]; hint?: string }
  const silent: PageDoc = { ...choice, input: { ...input, choices: choices.map(({ id, label }) => ({ id, label })) } }
  const second = { ...silent, id: 'second' }
  const e = new LessonEngine([silent, second], lessonTypes)
  e.send({ type: 'answer', value: 'half' })
  e.send({ type: 'check' })
  e.send({ type: 'continue' })
  e.send({ type: 'answer', value: 'two' })
  expect(e.send({ type: 'check' })).toMatchObject({ phase: 'hint', note: '' })
  // As a save from before hints were left out of the mark, and as one from after.
  for (const from of [[silent, second], [choice, { ...choice, id: 'second' }]]) {
    const saved = structuredClone(e.save())
    for (const page of from) saved.visits[page.id]!.signature = pageSignature(page)
    const back = new LessonEngine([choice, { ...choice, id: 'second' }], lessonTypes, { saved })
    expect(back.notices).toEqual([])
    expect(back.read()).toMatchObject({ phase: 'hint', mastered: ['choose-one'], note: 'That is how far it rises. Divide the 2 by the 4 it runs.' })
  }
})

const bars = (value: number) => ({ figure: { type: 'bars', title: 'Steps', bars: [{ label: 'Rise', value }, { label: 'Run', value: 2 }] } })
const code = (text: string) => ({ figure: { type: 'code', code: text } })
const under = (...before: object[]) => ({ ...choice, ...(before.length ? { before } : {}) }) as PageDoc

it('keeps a place when the picture above a question comes, changes or goes, and not when its code or words change', () => {
  const answered = (page: PageDoc) => {
    const e = new LessonEngine([page], lessonTypes)
    e.send({ type: 'answer', value: 'half' })
    e.send({ type: 'check' })
    return e.save()
  }
  const phase = (page: PageDoc, saved: unknown) => new LessonEngine([page], lessonTypes, { saved }).read().phase
  for (const [was, is] of [[under(), under(bars(1))], [under(bars(1)), under(bars(3))], [under(bars(1)), under()]] as const) expect(phase(is, answered(was))).toBe('right')
  expect(phase(under(code('b')), answered(under(code('a'))))).toBe('ask')
  expect(phase(under({ text: 'A ramp.' }), answered(under()))).toBe('ask')
  const program = (code: string) => ({ figure: { type: 'program', language: 'python', code } })
  expect(phase(under(program('print(2)')), answered(under(program('print(1)'))))).toBe('ask')
})

it('keeps a finished page when its question is reworded, and asks again when its answer is no longer right', () => {
  const second = { ...choice, id: 'second' }
  const e = new LessonEngine([choice, text, second], lessonTypes)
  e.send({ type: 'answer', value: 'half' })
  e.send({ type: 'check' })
  e.send({ type: 'continue' })
  e.send({ type: 'continue' })
  const saved = e.save()
  const back = (input: object) => new LessonEngine([{ ...choice, input: { ...choice.input as object, ...input } }, text, second], lessonTypes, { saved })
  const reworded = back({ prompt: 'How steep is it?' })
  expect(reworded.notices).toEqual([])
  expect(reworded.read()).toMatchObject({ page: { id: 'second' }, mastered: ['choose-one'] })
  expect(back({ answer: 'two' }).read()).toMatchObject({ phase: 'ask', page: { id: 'choose-one' } })
})

it('keeps a place saved before lines of code stood between backticks, and while they lost the spaces before them', () => {
  const lines = (...labels: string[]): PageDoc => ({ id: 'q', kind: 'put-in-order', input: { prompt: 'Order it.', items: labels.map((label, i) => ({ id: `${i}`, label })) } })
  const page = lines('for n in x:', '    print(n)', 'print("end")')
  const e = new LessonEngine([page], lessonTypes)
  e.send({ type: 'answer', value: ['0', '1', '2'] })
  expect(e.send({ type: 'check' }).phase).toBe('right')
  const savedAs = (was: PageDoc) => {
    const saved = e.save()
    return { ...saved, visits: Object.fromEntries(Object.entries(saved.visits).map(([id, visit]) => [id, { ...visit, signature: pageSignature(was) }])) }
  }
  const back = (was: PageDoc) => new LessonEngine([page], lessonTypes, { saved: savedAs(was) }).read().phase
  expect(back(page)).toBe('right')
  expect(back(lines('for n in x:', 'print(n)', 'print("end")'))).toBe('right')
  expect(back(lines('for n in x:', 'print(x)', 'print("end")'))).toBe('ask')
})

it('keeps work on a page this version cannot draw', () => {
  const e = new LessonEngine([choice, text], lessonTypes)
  e.send({ type: 'answer', value: 'half' })
  e.send({ type: 'check' })
  const old = new LessonEngine([choice, text], lessonTypes, { saved: e.save(), drawable: kind => kind !== 'choose-one' })
  expect(old.read()).toMatchObject({ phase: 'read', count: 1 })
  expect(new LessonEngine([choice, text], lessonTypes, { saved: old.save() }).read().mastered).toEqual(['choose-one'])
})

it('keeps work when a server returns the same page with its fields in another order', () => {
  const flip = (v: any): any => Array.isArray(v) ? v.map(flip)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v
  const tiles = example('build-from-tiles')
  const e = new LessonEngine([tiles], lessonTypes)
  e.send({ type: 'answer', value: solution(tiles) })
  e.send({ type: 'check' })
  expect(new LessonEngine([flip(tiles)], lessonTypes, { saved: e.save() }).read().phase).toBe('right')
})

it('shows a page that is done again, as it was left, and keeps the learner where they are', () => {
  const engine = new LessonEngine([text, choice, { ...text, id: 'last' }], lessonTypes)
  expect(engine.done).toEqual([])
  engine.send({ type: 'continue' })
  engine.send({ type: 'answer', value: solution(choice) })
  engine.send({ type: 'check' })
  engine.send({ type: 'continue' })
  const before = engine.save().visits
  expect(engine.done).toEqual(['text', 'choose-one'])
  expect(engine.look('choose-one')).toMatchObject({ phase: 'right', button: 'Continue', answer: solution(choice), page: { id: 'choose-one' } })
  expect(engine.look('text')).toMatchObject({ phase: 'read', page: { id: 'text' } })
  expect(engine.look('last')).toBeNull()
  expect(engine.read().page?.id).toBe('last')
  expect(engine.save().visits).toEqual(before)
})
