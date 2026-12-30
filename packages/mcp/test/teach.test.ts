// What an AI is told while it makes a course: before the blueprint, before each lesson, after a refusal, and at the end.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OFFERED, offeredOf, type LessonDoc, type PageDoc } from '@syntax-platform/course'
import { checkBlueprint, resumePlan, stableJson, type BlueprintInput } from '@syntax-platform/course/blueprint'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import { levelOf, SUBJECT_KEYS, type Plan, type Teaching } from '@syntax-platform/course/plan'
import { briefOf, goesOn, howToBlueprint, keyOf, orderFor, repairNext, writeNext } from '../src/teach.ts'

const all = courseLessonTypes()
const lessonTypes = offeredOf(all)
const sent = (more: Partial<BlueprintInput> = {}): BlueprintInput => ({
  subject: 'code', topic: 'Java', learner: 'never wrote code', name: 'Java Ticket Prices', goal: 'Write a program that prints the total for any number of tickets.',
  outcomes: ['print text', 'store numbers', 'decide with if'],
  chapters: [{ name: 'Make the program talk', can: 'print lines of text', outcomes: [1] }, { name: 'Remember numbers', can: 'store a number', outcomes: [2] }, { name: 'Make the program decide', can: 'say when a discount applies', outcomes: [3] }],
  ...more,
})
const blueprint = (more: Partial<BlueprintInput> = {}): Plan => {
  const done = checkBlueprint(sent(more), null)
  if (!done.ok) throw new Error(done.problems[0]!.message)
  return done.plan
}
const page = (id: string, kind: string) => ({ id, kind, input: all.get(kind)!.example }) as PageDoc
const written = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
/** The blueprint after a lesson in a chapter, with what it taught. */
const after = (plan: Plan, id: string, chapter: number, ideas: string[], later: string[] = [], done = false): Plan => ({
  ...plan,
  lessons: [...plan.lessons, { id, name: id, can: 'x', teach: ideas.join('; '), words: [], chapter: plan.chapters![chapter - 1]!.id }],
  taught: { ...plan.taught, [id]: { chapter: plan.chapters![chapter - 1]!.id, ideas, later } },
  chapters: plan.chapters!.map((one, n) => (done && n === chapter - 1 ? { ...one, done: true } : one)),
})
const holds = (text: string, ...words: string[]) => { for (const one of words) assert.ok(text.includes(one), `"${one}" is not in: ${text.slice(0, 300)}`) }
const lacks = (text: string, ...words: string[]) => { for (const one of words) assert.ok(!text.includes(one), `"${one}" is in it`) }
const ready = { request: 'ready' as const }

it('gives each subject its own key, and opens and ends on the next call', () => {
  assert.equal(new Set(SUBJECT_KEYS.map(subject => keyOf(subject, 'beginner'))).size, SUBJECT_KEYS.length)
  for (const subject of SUBJECT_KEYS) {
    const text = howToBlueprint({ subject, topic: 'x', level: 'beginner', ...ready })
    holds(text, keyOf(subject, 'beginner'), '## The blueprint', '## Lesson types')
    assert.match(text.split('\n')[1]!, /^Next: blueprint_course \{/)
    assert.match(text.split('\n').at(-1)!, /^Next: blueprint_course with/)
    assert.ok(text.length < 7000, `${subject}: ${text.length}`)
  }
  holds(howToBlueprint({ subject: 'code', topic: 'Python', learner: 'never wrote code', level: 'beginner', ...ready }), 'indentation')
  holds(howToBlueprint({ subject: 'maths', topic: 'quadratic equations', learner: 'grade 10', level: 'high-school', ...ready }), '# Quadratics')
  holds(howToBlueprint({ subject: 'code', topic: 'Java', learner: 'new', ...ready }), 'asks about is explained first')
})

it('has the person asked first when the request leaves too much open, and never twice', () => {
  for (const request of ['open', 'school'] as const) {
    const text = howToBlueprint({ subject: 'maths', topic: 'x', request })
    assert.match(text, /just start[\s\S]*task sheet[\s\S]*request "ready"/)
    lacks(text, keyOf('maths', 'high-school'), '## The blueprint')
  }
  lacks(howToBlueprint({ subject: 'maths', topic: 'x', ...ready }), '## Ask')
  assert.match(howToBlueprint({ subject: 'maths', topic: 'x' }), /## Ask[\s\S]*## The blueprint/)
})

it('never hands Claude a question about the level, and hands it to every other app', () => {
  for (const request of ['open', 'school', undefined] as const) {
    const asked = (app?: string) => howToBlueprint({ subject: 'other', topic: 'guitar', request }, app).split('## The blueprint')[0]!
    for (const app of ['Claude', 'Claude Code', 'claude.ai']) {
      assert.doesNotMatch(asked(app), /\*\*Level|beginner, intermediate|elementary, middle/)
      assert.match(asked(app), /Never ask for a level, grade, year or age[\s\S]*they can change it/)
    }
    for (const app of ['ChatGPT', 'Gemini', undefined]) holds(asked(app), '**Level:**')
  }
})

it('knows the order of lessons for the topics asked for most', () => {
  const first = (subject: Teaching, topic: string) => orderFor(subject, topic)?.split('\n')[0]
  assert.equal(first('code', 'Java for beginners'), '# Java')
  assert.equal(first('code', 'JavaScript'), '# JavaScript')
  assert.equal(first('code', 'Python 3'), '# Python')
  assert.equal(first('code', 'Rust'), undefined)
  assert.equal(first('maths', 'solving quadratic equations'), '# Quadratics')
  assert.match(orderFor('science', 'SNC2D unit 1')!, /coefficient/)
  assert.match(orderFor('science', 'converging lenses')!, /two rays/)
  // A class's own order: the unit it names beats the usual number.
  assert.match(orderFor('science', 'SNC2D unit 2: light and optics')!, /two rays|normal/)
  assert.match(orderFor('maths', 'MPM2D linear systems')!, /substitution and elimination/)
})

it('hands out the writing, the page kinds and the first brief once the blueprint is kept', () => {
  const plan = blueprint()
  const text = writeNext(plan, 'c1', null, lessonTypes, 'Saved.', true)
  holds(text, '## How a lesson is written', '## The page kinds', '- workspace:', 'Main.java runs', '## Write this now', 'Chapter 1 of 3: "Make the program talk"', 'Nothing is taught yet', 'Start with an outcome that still needs practice', 'For each page', 'name visible evidence, prior knowledge, one distinction', 'the next action', 'Ask only about visible or taught evidence')
  lacks(text, 'worked?', ', worked', 'Hello, World!')
  assert.match(text.split('\n')[1]!, /^Next: write_lesson \{"courseId":"c1","chapter":1,/)
  assert.match(text.split('\n').at(-1)!, /^Next: write_lesson \{"courseId":"c1","chapter":1,/)
  for (const subject of SUBJECT_KEYS) for (const level of LEVELS) {
    const { length } = writeNext({ ...plan, subject, level }, 'c1', null, lessonTypes, 'Saved.', true)
    // Handed out once per chat. It holds the writing repertoire: the general layer and the course's own subject layer.
    assert.ok(length < 11000, `${subject}, ${level}: ${length}`)
  }
  // Each lesson after is the brief alone.
  const short = writeNext(plan, 'c1', null, lessonTypes, 'Saved.', false)
  holds(short, 'Use the exact code', 'practice needed')
  lacks(short, '## The page kinds')
  assert.ok(short.length < 3000, `${short.length}`)
})

it('says in every brief what was taught so far and what was only shown, so the next lesson explains first', () => {
  const one = after(blueprint(), 'printing', 1, ['println prints the text in its quotes'], ['public', 'static'], true)
  const brief = briefOf(one, { lessons: [written('printing', page('r', 'read-code'))] })
  holds(brief, 'Chapter 2 of 3: "Remember numbers"', 'Outcomes: 2. store numbers (practice needed).', 'Taught so far: println prints the text in its quotes.', 'Shown, for later: public; static.', 'Start with an outcome that still needs practice', 'For each page', 'name visible evidence, prior knowledge, one distinction', 'the next action')
  assert.ok(brief.split('\n').length <= 10, brief)
  // Once a lesson in the chapter is written, the brief points up the climb.
  const two = after(one, 'numbers', 2, ['int keeps a whole number'], [], false)
  const next = briefOf(two, { lessons: [written('printing', page('r', 'read-code')), written('numbers', page('r', 'read-code'))] })
  holds(next, 'In this chapter so far: "numbers"', 'Keep the worked example nearby', 'int keeps a whole number', 'For each page', 'name visible evidence, prior knowledge, one distinction', 'the next action')
  const task = page('task', 'choose-one')
  const withPractice = { ...two, taught: { ...two.taught, numbers: { ...two.taught!.numbers!, evidence: [{ outcome: 2, pageId: task.id, content: stableJson(task) }] } } }
  const fresh = briefOf(withPractice, { lessons: [written('printing', page('r', 'read-code')), written('numbers', task)] })
  holds(fresh, 'store numbers (practice saved)', 'fresh case with less help')
  lacks(fresh, 'Start with an outcome that still needs practice')
  // What a later lesson taught is no longer for later.
  const taughtLater = after(two, 'public', 2, ['public lets other code use it'])
  lacks(briefOf(taughtLater, { lessons: ['printing', 'numbers', 'public'].map(id => written(id, page('r', 'read-code'))) }), 'Shown, for later: public;')
  // A lesson that teaches it in other words takes it off too.
  const shown = after(blueprint(), 'printing', 1, ['println prints the text in its quotes'], ['Finding the intersection exactly with algebra'], true)
  const solved = after(shown, 'numbers', 2, ['Find where the two plans cost the same exactly, with algebra: set the costs equal'])
  lacks(briefOf(solved, { lessons: ['printing', 'numbers'].map(id => written(id, page('r', 'read-code'))) }), 'Shown, for later')
})

it('gives a lesson in a course whose lessons stand alone an empty record, whichever says so', () => {
  const one = after(blueprint(), 'printing', 1, ['println prints the text in its quotes'], ['public', 'static'], true)
  const lessons = [written('printing', page('r', 'read-code'))]
  for (const brief of [briefOf({ ...one, order: 'standalone' }, { lessons }), briefOf(one, { lessons, order: 'standalone' })]) {
    holds(brief, 'Taught so far: nothing. This lesson stands alone', 'For each page', 'name visible evidence, prior knowledge, one distinction', 'the next action')
    lacks(brief, 'println prints the text', 'Shown, for later', 'Use again', 'builds on chapter')
    assert.ok(brief.split('\n').length <= 10, brief)
  }
  // An open course is still written in order, so its record stays; the course's own setting wins over the blueprint's.
  holds(briefOf({ ...one, order: 'open' }, { lessons }), 'Taught so far: println prints the text in its quotes.')
  holds(briefOf({ ...one, order: 'standalone' }, { lessons, order: 'in-order' }), 'Taught so far: println prints the text in its quotes.')
  holds(briefOf(one, { lessons, freeOrder: true }), 'Taught so far: println prints the text in its quotes.')
})

it('ends with the review once every chapter is done, with what Syntax noticed', () => {
  let plan = blueprint()
  plan = { ...plan, chapters: plan.chapters!.map(one => ({ ...one, done: true })) }
  const text = writeNext(plan, 'c1', { lessons: [] }, lessonTypes, 'Saved.', false, [{ at: '"Loops" pages[2]', code: 'question-long', message: 'This question is long.', fix: 'Shorten it.' }])
  holds(text, 'Every chapter has saved lessons and is ready for review', 'print text; store numbers; decide with if', 'press Publish', 'This question is long.')
  lacks(text, 'write_lesson {')
})

it('asks after a refusal for exactly the pages it named, with "at" as it must be sent', () => {
  const text = repairNext([{ at: 'pages[2]' }, { at: 'pages[2].input.choices' }], 'c1', { chapter: 1, name: 'Printing' })
  holds(text, 'Send only page 2, with "at"', '"chapter":1', '"name":"Printing"', '"at":2')
  lacks(text, '"at":1', '"at":3')
  holds(repairNext([{ at: 'pages[0]' }, { at: 'pages[3]' }], 'c1', { chapter: 2, name: 'x' }), 'pages 0, 3, each with "at"')
})

it('goes on in a new chat with the whole brief, or with the refused pages to mend', () => {
  const plan = after(blueprint(), 'printing', 1, ['println prints'])
  holds(goesOn(plan, 'c1', { lessons: [written('printing', page('r', 'read-code'))] }, lessonTypes), 'courseId "c1", 3 chapters, 1 lesson written', '## How a lesson is written', 'Taught so far: println prints')
  const refused: Plan = { ...plan, drafts: { second: { pages: [{ kind: 'text' }, { kind: 'keypad' }], words: [], refused: [1], problems: [{ at: 'pages[1]', code: 'x', message: 'Wrong.', fix: 'Fix.' }], sent: { chapter: 1, name: 'Second' } } } }
  const mend = goesOn(refused, 'c1', { lessons: [] }, lessonTypes)
  holds(mend, 'A lesson was refused: "Second", chapter 1.', 'Send only page 1', '"kind":"keypad","at":1')
  lacks(mend, '"kind":"text"')
  const laterDraft = { ...refused.drafts!.second!, sent: { chapter: 2, name: 'Later' } }
  const reopened = { ...refused, drafts: { later: laterDraft } }
  lacks(goesOn(reopened, 'c1', { lessons: [] }, lessonTypes), 'A lesson was refused')
})

it('keeps queued units from a course saved before blueprints', () => {
  const legacy = { ...blueprint(), chapters: undefined, units: ['Methods', 'Fabric Setup'] }
  const print = written('printing', page('r', 'read-code'))
  const plan = resumePlan(legacy, { lessons: [print] })
  assert.deepEqual(plan.chapters?.map(chapter => chapter.name), [legacy.name, 'Methods', 'Fabric Setup'])
  holds(briefOf(plan, { lessons: [print] }), 'Chapter 2 of 3: "Methods"')
})

it('takes the level from the key it was given for', () => {
  assert.equal(levelOf({ subject: 'maths', key: keyOf('maths', 'middle-school') }), 'middle-school')
  holds(howToBlueprint({ subject: 'maths', topic: 'x' }), 'You did not say a level')
  lacks(howToBlueprint({ subject: 'maths', topic: 'x', level: 'university' }), 'You did not say a level')
  assert.match(howToBlueprint({ subject: 'maths', topic: 'Derivatives', level: 'elementary', ...ready }), /## This level: Elementary[\s\S]*No letters for numbers/)
})

/** What may be offered one day: the few, those with tap and type alone, and one only. */
const LISTS = {
  few: ['text', 'passage', 'choose-one', 'choose-many', 'build-from-tiles', 'fill-gaps', 'put-in-order', 'match-pairs', 'keypad', 'plot', 'write-code'],
  tapAndType: ['text', 'choose-one', 'keypad'],
  one: ['text', 'choose-one'],
}
const NAME = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|read-code|write-code|keypad|workspace)\b|\bplot(?= \(|:|,)|'plot'/g
const namedIn = (text: string) => [...new Set(text.match(NAME)?.map(name => name.replaceAll("'", '')) ?? [])]

for (const [list, names] of Object.entries(LISTS)) it(`says nothing of a lesson type that is not offered, on any subject: ${list}`, () => {
  const offers = offeredOf(all, names)
  for (const subject of SUBJECT_KEYS) for (const topic of ['x', 'Python', 'Java', 'Circuits', 'Probability', 'Quadratic equations', 'Logic puzzles']) {
    const plan = { ...blueprint(), subject, topic }
    const said = [howToBlueprint({ subject, topic, level: 'beginner', ...ready }, undefined, offers), writeNext(plan, 'c', null, offers, 'Saved.', true)]
    for (const text of said) {
      assert.deepEqual(namedIn(text).filter(name => !names.includes(name)), [], `${subject}, ${topic}: ${text.slice(0, 60)}`)
      assert.doesNotMatch(text, /\{makes\}|\{asks\}|\bundefined\b| \(\)[ .]| ,|: *[.,]|[a-z]\.\.\s/)
    }
  }
})

it('offers a workspace on a language it runs, with that language alone, and never to tools that do not know it', () => {
  const kinds = (topic: string, offers = lessonTypes) => writeNext({ ...blueprint(), topic }, 'c', null, offers, 'Saved.', true)
  const row = (topic: string) => kinds(topic).split('\n').find(line => line.startsWith('- workspace:'))
  holds(row('Java')!, 'Main.java runs')
  holds(row('Python')!, 'main.py runs')
  for (const topic of ['JavaScript', 'HTML', 'Git']) assert.equal(row(topic), undefined, topic)
  assert.doesNotMatch(kinds('Java loops'), /- (?:drive-rover|run-code):/)
  assert.doesNotMatch(kinds('Java', offeredOf(all, OFFERED.filter(name => name !== 'workspace'))), /\bworkspace\b/i)
})
