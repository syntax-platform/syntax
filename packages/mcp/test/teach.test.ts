// What an AI is told while it makes a course: before it plans, before each lesson, and at the end.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OFFERED, offeredOf, type LessonDoc, type PageDoc } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import { checkPlan, levelOf, type Plan, type PlanInput } from '@syntax-platform/course/plan'
import { ASKING, BEFORE_YOU_SEND, CORE, COURSE_CLIMBS, COURSE_OPENS, HOW_TO_WRITE, SECOND_LOOK, SUBJECTS } from '../src/guidance.ts'
import { afterLesson, explainAgain, howToPlan, keyOf, planGoesOn, planKept, planNextUnit } from '../src/teach.ts'

const all = courseLessonTypes()
const lessonTypes = offeredOf(all)
const lesson = (name: string, more: Partial<NonNullable<PlanInput['lessons']>[number]> = {}) => ({ name, can: 'print a message', asks: 'Why does the text show without its quotes?', teach: 'println shows text', words: [], trap: 'forgetting the quotes', ...more })
const planned = (...lessons: ReturnType<typeof lesson>[]): Plan => {
  const done = checkPlan({ subject: 'coding', topic: 'Java', learner: 'never wrote code', name: 'Make Java Decide', goal: 'Write small programs that decide and repeat.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], lessons })
  if (!done.ok) throw new Error(done.problems[0]!.message)
  return done.plan
}
const plan = () => planned(lesson('Make It Talk'), lesson('Give It a Name', { words: [{ word: 'variable', means: 'a name for a value the program keeps' }] }), lesson('Go Round Again', { words: [{ word: 'loop', means: 'lines that run again and again' }] }))
const page = (id: string, kind: string) => ({ id, kind, input: all.get(kind)!.example }) as PageDoc
const [order, ask] = [page('o', 'put-in-order'), page('a', 'choose-one')]
const written = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
const holds = (text: string, ...words: string[]) => { for (const one of words) assert.ok(text.includes(one), `"${one}" is not in: ${text.slice(0, 200)}`) }
const lacks = (text: string, ...words: string[]) => { for (const one of words) assert.ok(!text.includes(one), `"${one}" is in it`) }

const made = (n: number, of = plan()) => ({ lessons: of.lessons.slice(0, n).map(({ id }) => written(id, order)) })
const ready = (subject: string, topic: string, level: PlanInput['level'] = 'beginner', learner = 'new to it') => howToPlan({ subject, topic, level, learner, request: 'ready' }, lessonTypes)

it('gives each subject its own way of teaching, and a key that shows it was read', () => {
  assert.equal(new Set(SUBJECTS.map(({ key }) => keyOf(key, 'beginner'))).size, SUBJECTS.length)
  for (const { key, order } of SUBJECTS) holds(ready(key, 'x'), keyOf(key, 'beginner'), CORE, COURSE_CLIMBS, order.text, '## Lesson Types', '"steps"')
  assert.equal(levelOf({ subject: 'maths', key: keyOf('maths', 'middle-school') }), 'middle-school')
  lacks(ready('maths', 'percentages'), 'SELECT', '- run-code:', '- write-code:')
})

it('plans and writes more lessons for a course of a subject that has no file, with the general rules', () => {
  const guitar = { ...plan(), subject: 'other', topic: 'Guitar' }
  holds(ready('other', 'Guitar'), CORE, COURSE_CLIMBS, '- put-in-order: ')
  holds(planKept(guitar, 'c1', null, lessonTypes), HOW_TO_WRITE)
})

it('has the person asked first when the request leaves too much open, and never twice', () => {
  for (const request of ['open', 'school'] as const) {
    const text = howToPlan({ subject: 'maths', topic: 'x', request }, lessonTypes)
    holds(text, ASKING, 'request "ready"')
    lacks(text, keyOf('maths', 'high-school'), CORE)
  }
  lacks(ready('maths', 'x'), ASKING)
  // An AI that did not say how open the request was is told when to ask along with the rest.
  holds(howToPlan({ subject: 'maths', topic: 'x' }, lessonTypes), ASKING, '## The Plan to Send')
})

it('hands out the notes of the level that was chosen, and of no other', () => {
  const told = ready('maths', 'Derivatives', 'elementary')
  assert.match(told, /## This Level: Elementary[\s\S]*No letters for numbers/)
  lacks(told, 'Definitions are exact', 'You did not say a level')
  holds(howToPlan({ subject: 'maths', topic: 'x' }, lessonTypes), 'You did not say a level')
  // A new chat has not read what the plan was made with.
  holds(planGoesOn({ ...plan(), level: 'university' }, 'c1', { lessons: [] }, lessonTypes), 'Definitions are exact', COURSE_CLIMBS)
})

it('gives everything about writing once, before the first lesson, and The Core before each of the others', () => {
  const kept = planKept(plan(), 'c1', null, lessonTypes)
  holds(kept, COURSE_OPENS, HOW_TO_WRITE, '## Rules for Code', '- choose-one: prompt', 'lessonId "make-it-talk"', 'First the introduction, which asks nothing. Then 6 to 14 pages, one move each')
  // The answer to the plan held these, in the same chat.
  lacks(kept, COURSE_CLIMBS, CORE, BEFORE_YOU_SEND)
  const next = afterLesson(plan(), 'c1', made(1), lessonTypes)
  assert.match(next, /1 of 3 lessons made[\s\S]*lessonId "give-it-a-name"[\s\S]*New words: variable \(a name for a value the program keeps\)\./)
  holds(next, CORE, 'The lesson before: print a message', '6 to 14 pages, one move each')
  lacks(next, COURSE_OPENS, HOW_TO_WRITE, 'the goal itself')
  // It says what was saved and what the plan has next. Pressing the AI to go on is not its place.
  assert.doesNotMatch(next, /\bnow\b|without stopping|Never say/i)
  const last = afterLesson(plan(), 'c1', made(2), lessonTypes)
  holds(last, CORE, 'This is the last lesson, so its last question is the whole of it', plan().job ?? plan().goal)
  const done = afterLesson(plan(), 'c1', made(3), lessonTypes)
  // A course is made and mended with plan_course and write_lesson alone: the person may have allowed no other tool.
  holds(done, 'Every planned lesson is made', BEFORE_YOU_SEND, 'call write_lesson with its lessonId')
  lacks(done, 'edit_course')
  lacks(last, 'edit_course')
})

it('gives a new chat all it takes to write the next lesson, without opening the course again', () => {
  const again = planGoesOn(plan(), 'c1', made(1), lessonTypes)
  holds(again, '1 of 3 lessons made', CORE, COURSE_CLIMBS, HOW_TO_WRITE, 'lessonId "give-it-a-name"', keyOf('coding', 'beginner'))
  lacks(again, COURSE_OPENS)
})

it('goes on to the next unit in the same course', () => {
  const text = afterLesson({ ...plan(), units: ['Loops'] }, 'c1', made(3), lessonTypes)
  assert.equal(text, planNextUnit({ ...plan(), units: ['Loops'] }, 'c1', 'Loops'))
  holds(text, '{"courseId":"c1","unit":"Loops"}', CORE)
})

it('hands the explanations of a lesson back once more, with the sentences Syntax is sure about marked, and the question after each', () => {
  const told = (body: string) => ({ id: 't', kind: 'text', input: { body } }) as PageDoc
  const again = explainAgain(plan(), written('one', ask, told('The loop decides when to stop. It prints 3 lines.'), ask))!
  holds(again, SECOND_LOOK, 'The learner: never wrote code', '"at":1', '"marked":[{"sentence":"The loop decides when to stop."', 'acts like a person', JSON.stringify((ask.input as { prompt: string }).prompt), '[{"at":1,"page":"the whole explanation, said again"},{"at":0,"reply":')
  lacks(again, '"sentence":"It prints 3 lines."')
  // It still fits once what is only said comes with it.
  assert.ok(again.length <= 9200, `${again.length} characters`)
  assert.equal(explainAgain(plan(), written('two', ask, order)), null)
})

it('tells of the simulations a topic has, with what each screen opens on, and of none where there are none', () => {
  const about = (subject: string, topic: string) => planKept({ ...plan(), subject, topic }, 'c1', null, lessonTypes)
  holds(about('science', 'Refraction of light'), '- bending-light: ', 'screen "intro" opens on a laser in air aimed at water', '"below" the material under the line (each "air", "water", "glass")', 'hide: "materials"', 'goal: anything in set; "angle-under"')
  // What an earlier screen had is only named, and what cannot be checked is said.
  holds(about('science', 'Lenses'), 'set: object, distance, rays, labels; "mirror"', 'goal: anything in set but object, rays, labels; image-distance')
  holds(about('maths', 'Slope of a line'), 'graphing-lines')
  lacks(about('coding', 'Python loops'), '## Simulations')
  lacks(about('maths', 'Percentages'), '## Simulations')
  // Each subject has a lesson type of its own, with its own example.
  holds(about('maths', 'Slope of a line'), 'A "maths-simulation" page', '"kind":"maths-simulation"')
  lacks(about('maths', 'Slope of a line'), 'science-simulation', 'bending-light')
  holds(about('science', 'Refraction of light'), 'A "science-simulation" page')
  lacks(about('science', 'Refraction of light'), 'maths-simulation', 'graphing-lines')
})

it('keeps every answer to a size that a free chat has room for', () => {
  const sizes = SUBJECTS.flatMap(({ key }) => ['Python', 'Java', 'Quadratic equations', 'Optics', 'Linear equations', 'Osmosis', 'Climate change'].flatMap(topic => LEVELS.map(level => {
    const one = { ...plan(), subject: key, topic, level }
    return { plan: ready(key, topic, level).length, first: planKept(one, 'c1', null, lessonTypes).length, next: afterLesson(one, 'c1', made(1), lessonTypes).length, done: afterLesson(one, 'c1', made(3), lessonTypes).length, again: planGoesOn(one, 'c1', made(1), lessonTypes).length }
  })))
  for (const [answer, most] of Object.entries({ plan: 8000, first: 14_300, next: 4000, done: 1500, again: 17_900 })) {
    const longest = Math.max(...sizes.map(size => size[answer as keyof typeof size]))
    assert.ok(longest <= most, `The "${answer}" answer is ${longest} characters long. At most ${most}. Shorten the guidance it is made of.`)
  }
})

it('tells how a page goes on with the last one, of a program where code is taught and else of a graph', () => {
  const told = (subject: string, topic: string) => planKept({ ...plan(), subject, topic }, 'c1', null, lessonTypes)
  holds(told('coding', 'Python'), '"goesOn": true keeps the program')
  holds(told('maths', 'Linear equations'), '"goesOn": true keeps the graph')
  lacks(told('history', 'Ancient Rome'), 'goesOn')
})

const NAME = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|read-code|run-code|write-code|logic-gates|drive-rover)\b/g
/** What may be offered one day: the few, those with tap and type alone, and one only. */
const LISTS = {
  few: ['text', 'passage', 'choose-one', 'choose-many', 'build-from-tiles', 'fill-gaps', 'put-in-order', 'match-pairs', 'keypad', 'plot', 'write-code'],
  tapAndType: ['text', 'choose-one', 'keypad'],
  one: ['text', 'choose-one'],
}
for (const [list, names] of Object.entries(LISTS)) it(`says nothing of a lesson type that is not finished, on any subject: ${list}`, () => {
  const offers = offeredOf(all, names)
  for (const { key: subject } of SUBJECTS) for (const topic of ['x', 'Python', 'HTML', 'Optics', 'Quadratic equations']) {
    const one = {
      subject, topic, learner: 'new to it', level: 'beginner', name: 'A Course', goal: 'Do something with it that they could not do before.', description: 'Work out a new case alone.', knows: [], later: [],
      lessons: ['one', 'two'].map(id => ({ id, name: id, can: 'do it', asks: 'Why is it so?', teach: 'try it', by: 'change-and-see: add bulbs until it is dim', trap: 'the wrong way', words: [] })),
    } as unknown as Plan
    const course = { lessons: [written('one', ask)] }
    for (const text of [howToPlan({ subject, topic, level: 'beginner', request: 'ready' }, offers), planKept(one, 'c', null, offers), planGoesOn(one, 'c', course, offers), afterLesson(one, 'c', course, offers)]) {
      assert.deepEqual([...new Set(text.match(NAME) ?? [])].filter(name => !names.includes(name)), [], `${subject}, ${topic}: ${text.slice(0, 60)}`)
      assert.doesNotMatch(text, /\bundefined\b| \(\)[ .]| ,/)
    }
  }
})

const workspacePlan = (topic: string, by = 'workspace: finish a method that adds up a sale') => ({
  subject: 'coding', topic, learner: 'new to it', level: 'high-school', name: 'A Course', goal: 'Write a till.', description: 'Work out a new case alone.', knows: [], later: [],
  lessons: [{ id: 'one', name: 'One Sale', can: 'write a method', asks: 'How does a number come back?', teach: '`return` hands it back', by, trap: 'printing it', words: [] }, { id: 'two', name: 'Two', can: 'x', asks: 'Why?', teach: 'y', by, trap: 'z', words: [] }],
}) as unknown as Plan

it('offers a workspace on a language it runs, with that language alone and its required fields', () => {
  const kept = (topic: string) => planKept(workspacePlan(topic), 'c', null, lessonTypes)
  const row = (topic: string) => kept(topic).split('\n').find(line => line.startsWith('- workspace:'))
  holds(row('Java')!, 'Main.java runs')
  holds(kept('Java'), 'files: [{name, code', 'It is one page, a workspace, and nothing beside it.', 'Begin "teach" with what the subject is')
  lacks(kept('Java'), COURSE_OPENS, ' pages.\nThe question to answer')
  lacks(afterLesson(workspacePlan('Java'), 'c', { lessons: [written('one', page('w', 'workspace'))] }, lessonTypes), '4 to 6 pages', 'what the subject is')
  lacks(kept('Java'), 'main.py', '- run-code:', 'At most half the questions pick from a list')
  holds(row('Python')!, 'main.py runs')
  lacks(kept('Python'), 'Main.java')
  for (const topic of ['JavaScript', 'HTML', 'Git']) assert.equal(row(topic), undefined, topic)
  const asked = (topic: string) => howToPlan({ subject: 'coding', topic, level: 'beginner', request: 'ready' }, lessonTypes)
  holds(asked('Java'), '- workspace: ')
  // Never beside a page that is written in Python, on a course about Java.
  for (const text of [kept('Java loops'), asked('Java loops')]) assert.doesNotMatch(text, /- (?:drive-rover|run-code):/)
  for (const text of [kept('Python loops'), asked('Python loops')]) assert.match(text, /- drive-rover:/)
  // And never to tools that do not know it.
  const older = offeredOf(all, OFFERED.filter(name => name !== 'workspace'))
  for (const text of [planKept(workspacePlan('Java', 'keypad: what it prints'), 'c', null, older), howToPlan({ subject: 'coding', topic: 'Java', level: 'beginner', request: 'ready' }, older)]) assert.doesNotMatch(text, /\bworkspace\b/i)
})

it('hands over the steps of a lesson as its pages, with the job the lesson adds to', () => {
  const step = (way: 'shown' | 'together' | 'alone', does: string) => ({ do: does, way, teaches: 'a list', uses: [], because: 'It comes next.' })
  const steps = [step('shown', 'Show two songs in one list'), step('together', 'Add a third song'), step('alone', 'Make a list of three songs')]
  const withSteps = { ...plan(), job: 'A playlist app that keeps, counts and plays songs.', lessons: plan().lessons.map(one => ({ ...one, steps, adds: 'Keeping songs in a list.' })) }
  const next = afterLesson(withSteps, 'c1', made(1), lessonTypes)
  holds(next, "The course's job: A playlist app that keeps, counts and plays songs. This lesson adds: Keeping songs in a list.", 'one page for each step below', 'Its steps, one page each', '1. shown: Show two songs in one list', '3. alone: Make a list of three songs')
  assert.doesNotMatch(next, /No step has them do/)
  // A method shown and never done alone is named, before the lesson is written.
  const two = [step('shown', 'Show substitution'), { ...step('shown', 'Show elimination'), teaches: 'elimination' }, { ...step('alone', 'Solve one by substitution'), teaches: 'substitution', uses: ['a list'] }]
  holds(afterLesson({ ...withSteps, lessons: withSteps.lessons.map(one => ({ ...one, steps: two })) }, 'c1', made(1), lessonTypes), 'No step has them do "elimination" alone. After each, add one question where they do it whole, alone, to the last number.')
})
