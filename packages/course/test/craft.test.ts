import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, craftProblemsAdded, mixChoices, spellOut, upgradeCourse, type CourseDoc, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { workPage } from '../src/work/index.js'
import { offeredOf } from '../src/offered.js'

const lessonTypes = offeredOf(courseLessonTypes())
const read = (id: string, body = 'A loop runs its body again and again.') => ({ id, kind: 'text', input: { body } }) as PageDoc
const ask = (id: string, input: object = {}) => ({
  id, kind: 'choose-one',
  input: {
    prompt: `What does line ${id.charCodeAt(0)} print?`, answer: 'a', why: 'The cut drops the decimals.',
    choices: [{ id: 'a', label: '7' }, { id: 'b', label: '8', hint: 'That rounds up. A cast does not.' }], ...input,
  },
}) as PageDoc
const order = (id: string) => ({ id, kind: 'put-in-order', input: lessonTypes.get('put-in-order')!.example }) as PageDoc
const course = (...pages: PageDoc[]) => {
  const checked = checkCourse({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'Loops', pages }] }, lessonTypes)
  if (!checked.ok) throw new Error(checked.problems[0]!.message)
  return checked.course
}
const codes = (...pages: PageDoc[]) => craftProblems(course(...pages), lessonTypes).map(problem => problem.code)

describe('craftProblems', () => {
  it('passes a lesson that is mostly doing', () => {
    expect(codes(ask('a'), read('b'), order('c'), ask('d'), read('e'), ask('f'))).toEqual([])
    // Explaining, twice in a row even, is how a beginner is taught. It is refused only when it is nearly all there is.
    expect(codes(ask('a'), read('b'), read('c'), ask('d'), read('e'), order('f'))).toEqual([])
    const shown = { ...ask('a', { prompt: 'What does this program print?' }), before: [{ figure: { type: 'code', language: 'java', code: 'System.out.println(1);' } }] } as PageDoc
    expect(codes(shown)).toEqual([])
  })

  it('names each thing that made the first AI courses poor', () => {
    expect(codes(ask('a'), read('b'), read('c'), read('d'), order('e'), ask('f'))).toEqual(['reading-run'])
    expect(craftProblems({ lessons: [
      { id: 'open', name: 'What Is a Loop', pages: [ask('a'), read('b'), order('c')] },
      { id: 'later', name: 'Loops', pages: [ask('a'), read('b'), read('c'), order('d'), read('e'), read('f')] },
    ] }, lessonTypes).map(problem => problem.code)).toEqual(['reading-most'])
    expect(codes(read('a', 'word '.repeat(121)))).toEqual(['reading-long', 'section-unheaded'])
    expect(codes(read('a', 'In this lesson you will learn what a loop is.'))).toEqual([])
    expect(codes(read('a', 'Build: open your IDE and make a new file.'))).toEqual(['sends-away'])
    expect(craftProblems({ lessons: [
      { id: 'open', name: 'What Is a Loop', pages: [ask('a'), read('b'), order('c')] },
      { id: 'later', name: 'Loops', pages: [read('d', 'In this lesson you will learn what a loop is.'), ask('e'), order('f')] },
    ] }, lessonTypes).map(problem => problem.code)).toContain('about-the-course')
    expect(craftProblems({ lessons: [
      { id: 'open', name: 'What Is a Loop', pages: [ask('a'), read('b'), order('c')] },
      { id: 'later', name: 'Loops', pages: [ask('d', { prompt: 'What is the real goal of this course?' }), read('e'), order('f')] },
    ] }, lessonTypes).map(problem => problem.code)).toContain('about-the-course')
    expect(codes(ask('a', { prompt: 'What does this program print?' }))).toEqual(['code-not-shown'])
    // Lines of code to put in order are the code on the page.
    const lines = { id: 'o', kind: 'put-in-order', input: { prompt: 'Put the lines in order so the program prints the right total for 6 tickets: Total: 16.', items: [{ id: 'a', label: 'int tickets = 6;' }, { id: 'b', label: 'int total = tickets * 3;' }, { id: 'c', label: 'System.out.println("Total: " + total);' }], why: 'Store the count, then print.' } } as PageDoc
    expect(codes(lines)).not.toContain('code-not-shown')
    // Its reason names nothing from the code, which is a note of its own (wording.ts).
    expect(codes(ask('a', { prompt: 'What does this print?\n\n```java\nSystem.out.println("Hi");\n```' }))).toEqual(['fence-in-question', 'why-without-case'])
    // A code task shows its prompt as written, so the output it asks for sits in a box there.
    const task = { id: 'w', kind: 'workspace', input: { ...lessonTypes.get('workspace')!.example as object, prompt: 'Make it print:\n\n```text\nHi\n```' } } as PageDoc
    expect(codes(task)).not.toContain('fence-in-question')
    expect(codes({ ...ask('a'), before: [{ text: 'word '.repeat(96) }] })).toEqual(['page-heavy'])
    const many = { id: 'm', kind: 'match-pairs', input: lessonTypes.get('match-pairs')!.example } as PageDoc
    expect(codes(ask('a'), many, ask('c'), ask('d'))).toEqual(['only-choosing'])
    expect(codes(read('a', 'Java runs on:\n\n• phones\n• servers\n• games'))).toEqual(['reading-list'])
    expect(codes(ask('a', { prompt: 'Which of these are reasons the tutorial gives for using Java?' }))).toEqual(['asks-about-the-text'])
    expect(codes(ask('a', { prompt: 'The same program, but age is 12. What does it print?' }))).toEqual(['not-on-the-page'])
    expect(codes({ ...ask('a'), before: [{ text: 'The shoes cost the new price from the last page.' }] })).toEqual(['not-on-the-page'])
    for (const said of ['Ana reads the book. What stands on the last page?', 'What stands on the last page of the bill?', 'What does it cost now?']) expect(codes(ask('a', { prompt: said })), said).toEqual([])
    expect(codes(ask('a', { prompt: 'Tap the box labelled 7.' }))).toEqual(['only-press'])
    for (const said of ['Choose the number after 6, not 7.', 'Pick the answer to 7 + 0.', 'Is it 7?']) expect(codes(ask('a', { prompt: said })), said).toEqual([])
    expect(codes(ask('a', { choices: [{ id: 'a', label: '7' }, { id: 'b', label: '8' }] }))).toEqual(['silent-mistake'])
    expect(codes(ask('a', { choices: [{ id: 'a', label: 'seven' }, { id: 'b', label: '8', hint: 'It prints seven.' }, { id: 'c', label: '9', hint: 'Nothing is added.' }] }))).toEqual(['hint-gives-answer'])
    // "Line 7" does not say that the answer is 7.
    expect(codes(ask('a', { choices: [{ id: 'a', label: '7' }, { id: 'b', label: '8', hint: 'Look at line 7 again.' }, { id: 'c', label: '9', hint: 'Nothing is added.' }] }))).toEqual([])
    expect(codes(ask('a', { why: undefined }))).toEqual(['no-reason'])
    expect(codes(ask('a'), ask('b'), ask('c'), ask('d'))).toEqual(['one-kind-only'])
  })

  it('holds a new lesson to more: it has code to write, one subject, and a way of its own', () => {
    expect(codes(read('a'), ask('b'), order('c'))).toEqual([])
    const shown = (id: string) => ({ ...ask(id), before: [{ figure: { type: 'code', language: 'java', code: 'System.out.println(1);' } }] }) as PageDoc
    expect(codes(shown('a'), shown('b'), order('c'))).toEqual(['only-picks'])
    const trace = workPage('keypad', { prompt: 'What prints?', sameAs: '1', form: 'number', whyRight: 'The argument to println is 1.' })
    if (!trace.ok) throw new Error(JSON.stringify(trace))
    expect(codes(shown('a'), { ...shown('b'), kind: 'keypad', input: trace.input }, order('c'))).not.toContain('only-picks')
    const named = (...names: string[]) => craftProblems({ lessons: names.map((name, i) => ({ id: `l${i}`, name, pages: [ask('a'), read('b'), order('c')] })) }, lessonTypes).map(problem => `${problem.at} ${problem.code}`)
    expect(named('Stop One Early', 'Supply and Demand')).toEqual([])
    expect(named('03 · Loops', 'Operators, Strings and Logic')).toEqual(['lessons[0] crowded-name', 'lessons[1] crowded-name'])
    expect(named('One', 'Two', 'Three', 'Four')).toEqual(['lessons[3] one-mould'])
  })

  it('asks nothing that the example an AI copies does not do', () => {
    for (const lessonType of lessonTypes.list()) expect(codes({ id: 'a', kind: lessonType.kind, input: lessonType.example } as PageDoc), lessonType.kind).toEqual([])
  })

  it('leaves ordinary words alone: a lesson may be the subject, and a hint may repeat the question', () => {
    expect(codes(ask('a', { prompt: 'The text on the sign says 40. How fast may you drive?' }))).toEqual([])
    expect(codes(ask('a', { prompt: 'Which two lines are on the same graph?' }))).toEqual([])
    expect(codes(ask('a', { prompt: 'Is 7.9 cut to 7 or to 8?', choices: [{ id: 'a', label: '7' }, { id: 'b', label: '8', hint: 'Look at 7 and 8 on the number line.' }] }))).toEqual([])
  })

  it('sees a hint on a pair that names its partner', () => {
    const input = lessonTypes.get('match-pairs')!.example as { prompt: string; pairs: { hint?: string }[] }
    const hinted = (hint: string) => codes({ id: 'm', kind: 'match-pairs', input: { ...input, pairs: [{ ...input.pairs[0], hint }, ...input.pairs.slice(1)] } } as PageDoc)
    expect(hinted('Its slope is 1/2.')).toEqual(['hint-gives-answer'])
    expect(hinted('It climbs less than it goes along.')).toEqual([])
  })

  it("finds nothing to say about Syntax's own courses", () => {
    const folder = new URL('../../../courses/', import.meta.url)
    const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.syntax'))
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const checked = checkCourse(upgradeCourse(JSON.parse(readFileSync(new URL(file, folder), 'utf8'))).input, lessonTypes)
      if (!checked.ok) throw new Error(file)
      expect(craftProblems(checked.course, lessonTypes), file).toEqual([])
    }
  })
})

it('blocks an edit only for what the edit made worse', () => {
  const before = course(read('a'), read('b'), ask('c'))
  expect(craftProblemsAdded(before, { ...before, lessons: [{ ...before.lessons[0]!, pages: [ask('new'), ...before.lessons[0]!.pages] }] }, lessonTypes)).toEqual([])
  const worse: CourseDoc = { ...before, lessons: [{ ...before.lessons[0]!, pages: [...before.lessons[0]!.pages, ask('d', { why: undefined })] }] }
  const beside = { ...before, lessons: [...before.lessons, { id: 'n', name: 'New', pages: before.lessons[0]!.pages }] }
  expect(craftProblemsAdded(before, beside, lessonTypes).map(problem => `${problem.at} ${problem.code}`)).toEqual([])
  expect(craftProblemsAdded(before, worse, lessonTypes).map(problem => problem.at)).toEqual(['lessons[0].pages[3].input.why'])
})

it('spreads the right choice over the places, always the same way, and leaves numbers in order', () => {
  const letters = ['a', 'b', 'c', 'd'].map(id => ({ id, label: `Choice ${id}`, hint: 'x' }))
  const places = Array.from({ length: 400 }, (_, i) => (mixChoices(ask(`page-${i}`, { choices: letters })).input as { choices: { id: string }[] }).choices.findIndex(choice => choice.id === 'a'))
  for (const place of [0, 1, 2, 3]) expect(places.filter(p => p === place).length).toBeGreaterThan(70)
  expect(mixChoices(ask('p', { choices: letters }))).toEqual(mixChoices(ask('p', { choices: letters })))
  const numbers = ask('p', { choices: [{ id: 'x', label: '1' }, { id: 'y', label: '2' }, { id: 'z', label: '10' }] })
  expect(mixChoices(numbers)).toBe(numbers)
})

it('spells out a lesson sent whole as edits every older reader knows', () => {
  expect(spellOut([{ op: 'lesson.add', args: { id: 'l2', name: 'Two', at: 1, pages: [read('a'), ask('b')] } }])).toEqual([
    { op: 'lesson.add', args: { id: 'l2', name: 'Two', at: 1, firstPage: read('a') } },
    { op: 'page.add', args: { lessonId: 'l2', page: ask('b') } },
  ])
  const old = { op: 'lesson.add', args: { id: 'l2', name: 'Two', firstPage: read('a') } }
  expect(spellOut([old])).toEqual([old])
})

it('maths on a tile of a sentence stands between $ signs, and code may hold what it likes', () => {
  const gaps = (id: string, input: object) => ({ id, kind: 'fill-gaps', input: { prompt: 'Finish it.', text: 'I ate ___ of it.', why: 'One of four.', mistakes: [{ put: 'half', say: 'Half is two of the four.' }], ...input } }) as PageDoc
  const found = (input: object) => codes(gaps('a', input)).filter(code => code === 'maths-as-text')
  expect(found({ answers: ['$\\frac{1}{4}$'], extra: ['half', '$\\sqrt{4}$', '$4^{2}$', 'about $5'] })).toEqual([])
  expect(found({ answers: ['\\frac{1}{4}'], extra: ['half'] })).toEqual(['maths-as-text'])
  expect(found({ answers: ['$\\frac{1}{4}$'], extra: ['half', '4^{2}'] })).toEqual(['maths-as-text'])
  expect(found({ language: 'text', text: 'echo ___;', answers: ['$total'], extra: ['half', '\\frac{1}{4}'] })).toEqual([])
})
