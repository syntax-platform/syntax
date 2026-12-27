import { describe, expect, it } from 'vitest'
import { applyOps, asPassage, checkCourse, craftProblems, cutPages, findWords, lostMarks, newCourse, passageBefore, passagesInOps, readPassage, sentencesOf, LessonEngine, withPassages, type CourseDoc, type PageDoc, type Passage } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const lessonTypes = courseLessonTypes()
/** Cuts as if a page held this many letters. */
const cut = (passage: Passage, room: number) => cutPages(passage, (from, to) => passage.pieces.slice(from, to).reduce((sum, { text }) => sum + text.length, 0) <= room)
const pagesOf = (passage: Passage, room: number) => {
  const starts = cut(passage, room)
  return starts.map((from, i) => passage.pieces.slice(from, starts[i + 1]).map(({ text }) => text).join('').trim())
}
const long = (sentences: number, words = 'The river ran on past the mill and the dark trees') => Array.from({ length: sentences }, (_, n) => `${words} ${n}.`).join(' ')
const page = (id: string, kind: string, input: unknown, more: object = {}): PageDoc => ({ id, kind, input, ...more })
const ask = (id: string, more: object = {}) => page(id, 'choose-one', { prompt: 'Which?', choices: [{ id: 'a', label: 'One' }, { id: 'b', label: 'Two', hint: 'Look again.' }], answer: 'a', why: 'Because.' }, more)
const course = (...pages: PageDoc[]): CourseDoc => ({ ...newCourse('c', 'C'), lessons: [{ id: 'l', name: 'L', pages }] })

describe('sentences', () => {
  const split = (text: string) => sentencesOf(text).map(one => one.trim())
  it('ends where a sentence ends', () => {
    expect(split('He ran. Did he fall? Yes! "Stop," she said. "Now."')).toEqual(['He ran.', 'Did he fall?', 'Yes!', '"Stop," she said.', '"Now."'])
    expect(split('Mr. Smith met Dr. J. Watson at 3.15 p.m. on Monday. They talked.')).toEqual(['Mr. Smith met Dr. J. Watson at 3.15 p.m. on Monday.', 'They talked.'])
    expect(split('"Stop!" she cried. It was I. Nobody else came.')).toEqual(['"Stop!" she cried.', 'It was I.', 'Nobody else came.'])
  })
  it('never cuts a formula, code or bold words', () => {
    expect(split('Take $f(x) = 1. X$ here. Then `a. B` runs. **Look. Listen.** Done.')).toEqual(['Take $f(x) = 1. X$ here.', 'Then `a. B` runs.', '**Look. Listen.**', 'Done.'])
  })
  it('reads other languages', () => {
    expect(split('吾輩は猫である。名前はまだ無い。「どこだ。」と言った。')).toHaveLength(4)
    expect(split('यह पहला है। यह दूसरा है।')).toHaveLength(2)
    expect(split('هل هذا صحيح؟ نعم.')).toHaveLength(2)
    expect(split('¿Dónde está? «No lo sé.» Se fue.')).toHaveLength(3)
  })
})

describe('taking a text apart', () => {
  it('tells a poem from prose and from people talking', () => {
    const poem = readPassage('Tyger Tyger, burning bright,\nIn the forests of the night;\nWhat immortal hand or eye,\nCould frame thy fearful symmetry?\n\nIn what distant deeps or skies.\nBurnt the fire of thine eyes?\nOn what wings dare he aspire?\nWhat the hand, dare seize the fire?')
    expect(poem.form).toBe('poem')
    expect(poem.blocks.map(({ kind, line }) => [kind, line])).toEqual([['lines', 1], ['lines', 5]])
    expect(readPassage('"Hello," said Tom.\n"Hello," said Ann.\n"Where to?"\n"Home."\n"Now?"').form).toBe('prose')
    expect(readPassage('One line.\nAnother.', 'poem').blocks[0]!.kind).toBe('lines')
  })
  it('joins the printed lines of a book, and keeps its paragraphs', () => {
    const printed = 'It was a bright cold day in April, and the clocks were strik-\ning thirteen. Winston hurried on through the glass doors of the\nmansions, though not quickly enough to stop a swirl of dust.\n\nThe hallway smelt of boiled cabbage and of old rag mats, and at\none end of it a coloured poster had been tacked to the wall.'
    const { blocks, pieces } = readPassage(printed)
    expect(blocks.map(({ kind }) => kind)).toEqual(['words', 'words'])
    expect(pieces.map(({ text }) => text).join('').replace('\u00ad', '')).toContain('were striking thirteen')
    const pdf = readPassage(printed.replace('\n\n', '\n').replace('not quickly enough to stop a swirl of dust.', 'slowly.'))
    expect(pdf.blocks).toHaveLength(2)
  })
  it('keeps a heading and a list', () => {
    expect(readPassage('## Heat\nIt spreads.\n\n- one\n- two').blocks.map(({ kind }) => kind)).toEqual(['heading', 'words', 'lines'])
  })
})

describe('cutting into pages', () => {
  it('loses nothing and cuts only between sentences', () => {
    const text = [long(14), long(9), long(20)].join('\n\n')
    const pages = pagesOf(readPassage(text), 500)
    expect(pages.join('').replace(/\s+/g, '')).toBe(text.replace(/\s+/g, ''))
    for (const one of pages) expect(one).toMatch(/\.$/)
    expect(pages.length).toBeGreaterThan(4)
  })
  it('ends a page with its paragraph when that ends near the foot', () => {
    const passage = readPassage([long(9), long(9)].join('\n\n'))
    expect(cut(passage, 560)[1]).toBe(9)
  })
  it('keeps a quotation together, and cuts a long speech between its sentences', () => {
    const told = readPassage(`${long(6)} “I came. I saw. I won, and I shall come again.” ${long(6)}`)
    const inside = told.pieces.flatMap(({ held }, i) => (held ? [i] : []))
    expect(inside).toEqual([7, 8])
    for (const room of [330, 345, 360, 380]) for (const start of cut(told, room)) expect(inside).not.toContain(start)
    expect(cut(readPassage(`“${long(30)}”`), 300).length).toBeGreaterThan(4)
  })
  it('gives one huge sentence a page of its own', () => {
    const huge = `${'and on and on '.repeat(120).trim()}.`
    expect(cut(readPassage(`${long(3)} And ${huge} ${long(3)}`), 400)).toEqual([0, 3, 4])
    expect(cut(readPassage('w'.repeat(3000)), 200)).toEqual([0])
  })
  it('cuts a poem between verses, never through a line', () => {
    const verse = 'A line that runs on and\nAnother that runs on so\nA third that ends as it began\nA fourth'
    const poem = readPassage([verse, verse, verse, verse].join('\n\n'), 'poem')
    expect(cut(poem, 230)).toEqual([0, 8])
    expect(poem.pieces).toHaveLength(16)
  })
  it('leaves no heading at a foot and no last page with one line', () => {
    const passage = readPassage(`${long(8)}\n\n## Next\n\n${long(8)}`)
    for (let room = 300; room < 700; room += 20) for (const start of cut(passage, room)) expect(start).not.toBe(9)
    const [, second] = cut(readPassage(long(11)), 580)
    expect(second).toBeLessThan(9)
  })
  it('does not ask for many measurements', () => {
    const passage = readPassage(Array.from({ length: 40 }, () => long(9)).join('\n\n'))
    let asked = 0
    cutPages(passage, (from, to) => { asked++; return to - from <= 12 })
    expect(asked).toBeLessThan(320)
  })
})

describe('words a question points at', () => {
  const passage = readPassage('She said, “I don’t know \u2014 not yet.” Then **nobody** spoke.\n\nThe end.')
  it('finds them whatever marks they are written with', () => {
    expect(findWords(passage, '"I don\'t know - not yet."')).toEqual([{ piece: 0, from: 11, to: 35 }])
    expect(findWords(passage, 'nobody spoke')!.map(({ piece }) => piece)).toEqual([1])
    expect(findWords(passage, 'spoke. The end')!.map(({ piece }) => piece)).toEqual([1, 2])
    expect(findWords(passage, 'somebody spoke')).toBeNull()
  })
  it('finds lines of a poem written with a stroke between them', () => {
    expect(findWords(readPassage('one two\nthree four\nfive', 'poem'), 'two / three four')).toHaveLength(2)
  })
  it('says which mark is not there', () => {
    const story = page('story', 'passage', { text: 'A fox ran.', author: 'Aesop' })
    expect(lostMarks({ pages: [story, ask('q', { mark: 'a fox' }), ask('r', { mark: ['fox', 'a hen'] })] })).toEqual([{ page: 2, message: 'The passage does not say "a hen".' }])
    expect(lostMarks({ pages: [ask('q', { mark: 'fox' })] })).toHaveLength(1)
    expect(craftProblems(course(story, ask('q', { mark: 'a hen' })), lessonTypes).map(({ code }) => code)).toContain('mark-not-there')
  })
})

describe('a text page that holds too much', () => {
  const body = [long(10), long(10)].join('\n\n')
  it('becomes a passage, and one line says so', () => {
    const turned = asPassage(page('why', 'text', { title: 'Why Rivers Bend', body }))!
    expect(turned.page).toMatchObject({ id: 'why', kind: 'passage', input: { title: 'Why Rivers Bend', text: body } })
    expect(turned.note).toBe('240 words is too long for a text page, so this is now a passage. Shorten or split it to keep text pages.')
    expect(turned.note.length).toBeLessThanOrEqual(120)
    expect(lessonTypes.get('passage')!.input.safeParse(turned.page.input).success).toBe(true)
  })
  it('turns at the 121st word', () => {
    expect(asPassage(page('a', 'text', { body: 'word '.repeat(120) }))).toBeNull()
    expect(asPassage(page('a', 'text', { body: 'word '.repeat(121) }))).not.toBeNull()
  })
  it('stays a text page when it fits, shows something above, or was chosen as something else', () => {
    expect(asPassage(page('a', 'text', { body: long(9) }))).toBeNull()
    expect(asPassage(page('a', 'text', { body }, { before: [{ text: 'x' }] }))).toBeNull()
    expect(asPassage(page('a', 'passage', { text: body }))).toBeNull()
    expect(asPassage(null as never)).toBeNull()
  })
  it('takes a course that is sent, longer than a text page can be', () => {
    const sent = course(page('t', 'text', { body: `${body}\n\n${body}` }), ask('q'))
    expect(checkCourse(sent, lessonTypes).ok).toBe(false)
    const { course: turned, notes } = withPassages(sent)
    expect(checkCourse(turned, lessonTypes).ok).toBe(true)
    expect(notes).toHaveLength(1)
    expect(sent.lessons[0]!.pages[0]!.kind).toBe('text')
    expect(withPassages('nonsense')).toEqual({ course: 'nonsense', notes: [] })
  })
  it('turns what an edit writes, and undo brings the text page back', () => {
    const now = course(page('t', 'text', { body: 'Short.' }), ask('q'))
    const { calls, notes } = passagesInOps(now, [{ op: 'page.set', args: { lessonId: 'l', pageId: 't', input: { body } } }, { op: 'page.set', args: { lessonId: 'l', pageId: 'q', mark: 'mill' } }])
    expect(notes).toHaveLength(1)
    const done = applyOps(now, calls, lessonTypes)
    if (!done.ok) throw new Error(done.fix)
    expect(done.course.lessons[0]!.pages.map(one => [one.kind, one.mark])).toEqual([['passage', undefined], ['choose-one', 'mill']])
    const back = applyOps(done.course, [done.undo], lessonTypes)
    expect(back.ok && back.course).toEqual(now)
  })
  it('says when an edit drops the mistake replies a page had', () => {
    const now = course(page('k', 'keypad', { prompt: 'Two and two?', answer: '4', mistakes: [{ entry: '22', say: 'That joins them.' }] }))
    const set = (input: object) => passagesInOps(now, [{ op: 'page.set', args: { lessonId: 'l', pageId: 'k', input } }]).notes
    expect(set({ prompt: 'Two and three?', answer: '5' })).toEqual(['Page k lost its mistake replies, because a new input replaces the whole page. Send them again if they still fit.'])
    expect(set({ prompt: 'Two and three?', answer: '5', mistakes: [] })).toEqual([])
  })
  it('counts in characters where words have no spaces, and in lines', () => {
    expect(asPassage(page('a', 'text', { body: '吾輩は猫である。'.repeat(80) }))!.note).toMatch(/^640 characters /)
    expect(asPassage(page('a', 'text', { body: '吾輩は猫である。'.repeat(25) }))).toBeNull()
    expect(asPassage(page('a', 'text', { body: 'ฉันรักแมว'.repeat(150) }))).not.toBeNull()
    expect(asPassage(page('a', 'text', { body: 'One short line\n'.repeat(21) }))).not.toBeNull()
  })
})

describe('reading and going back', () => {
  const pages = [page('intro', 'text', { body: 'Hello.' }), page('story', 'passage', { text: long(40) }), ask('q'), page('second', 'passage', { text: 'Two.' }), ask('r')]
  it('keeps the place through a reload, and is not a question', () => {
    const engine = new LessonEngine(pages, lessonTypes)
    engine.send({ type: 'continue' })
    expect(engine.read()).toMatchObject({ button: 'Continue', answer: { at: 0 }, graded: ['q', 'r'] })
    engine.send({ type: 'answer', value: { at: 17 } })
    const again = new LessonEngine(pages, lessonTypes, { saved: JSON.parse(JSON.stringify(engine.save())) })
    expect(again.read()).toMatchObject({ page: { id: 'story' }, answer: { at: 17 } })
    expect(again.notices).toEqual([])
    expect(again.send({ type: 'continue' }).page!.id).toBe('q')
  })
  it('gives each question the last passage before it', () => {
    expect(['intro', 'story', 'q', 'r', 'gone'].map(id => passageBefore(pages, id)?.id ?? null)).toEqual([null, null, 'story', 'second', null])
  })
})
