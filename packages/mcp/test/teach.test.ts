// What an AI is told while it makes a course: before it plans, before each lesson, and at the end.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LEVELS, OFFERED, offeredOf, type LessonDoc, type PageDoc } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import { checkPlan, EXAMPLE_LESSONS, levelOf, SUBJECT_KEYS, type Plan, type PlanInput, type Teaching } from '@syntax-platform/course/plan'
import { afterLesson, howToPlan, keyOf, orderFor, planGoesOn, planKept } from '../src/teach.ts'

const all = courseLessonTypes()
const lessonTypes = offeredOf(all)
const lesson = (name: string, more: Partial<NonNullable<PlanInput['lessons']>[number]> = {}) => ({ name, can: 'print a message', asks: 'Why does the text show without its quotes?', teach: 'println shows text', words: [], trap: 'forgetting the quotes', ...more })
const planned = (...lessons: ReturnType<typeof lesson>[]): Plan => {
  const done = checkPlan({ subject: 'code', topic: 'Java', learner: 'never wrote code', name: 'Make Java Decide', goal: 'Write small programs that decide and repeat.', lessons })
  if (!done.ok) throw new Error(done.problems[0]!.message)
  return done.plan
}
const plan = () => planned(lesson('Make It Talk'), lesson('Give It a Name', { words: [{ word: 'variable', means: 'a name for a value the program keeps' }] }), lesson('Go Round Again', { words: [{ word: 'loop', means: 'lines that run again and again' }] }))
const page = (id: string, kind: string) => ({ id, kind, input: all.get(kind)!.example }) as PageDoc
const [order, ask] = [page('o', 'put-in-order'), page('a', 'choose-one')]
const written = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
const holds = (text: string, ...words: string[]) => { for (const one of words) assert.ok(text.includes(one), `"${one}" is not in: ${text.slice(0, 200)}`) }
const lacks = (text: string, ...words: string[]) => { for (const one of words) assert.ok(!text.includes(one), `"${one}" is in it`) }

it('gives each subject its own way of teaching, and a key that shows it was read', () => {
  assert.equal(new Set(SUBJECT_KEYS.map(subject => keyOf(subject, 'beginner'))).size, SUBJECT_KEYS.length)
  for (const subject of SUBJECT_KEYS) {
    const text = howToPlan({ subject, topic: 'x', level: 'beginner' })
    holds(text, keyOf(subject, 'beginner'))
    // One answer an AI reads whole. A tool's answer is cut off at 25,000 tokens in some apps, and skimmed long before.
    assert.ok(text.length < 9000, `${subject}: ${text.length}`)
  }
  holds(howToPlan({ subject: 'code', topic: 'Java', learner: 'never wrote code', request: 'ready', level: 'beginner' }), 'teaching-code', 'or for java', 'does not wait for that call', '## The climb', '"harder"')
  holds(howToPlan({ subject: 'maths', topic: 'quadratic equations', learner: 'grade 10', request: 'ready', level: 'high-school' }), 'teaching-maths', 'or for quadratics')
  holds(howToPlan({ subject: 'code', topic: 'Python', learner: 'never wrote code', request: 'ready', level: 'beginner' }), "The first item below is that lesson's try", 'five-lesson quiz', 'Skip any the learner already knows')
  lacks(howToPlan({ subject: 'code', topic: 'Python', learner: 'never wrote code', request: 'ready', level: 'beginner' }), 'first 4 of these')
  holds(howToPlan({ subject: 'maths', topic: 'percentages', learner: 'never used percentages', request: 'ready', level: 'elementary' }), 'take-hold', 'Half the lessons or more turn on take-hold.', 'If they already know fractions')
  lacks(howToPlan({ subject: 'maths', topic: 'percentages', learner: 'never used percentages', request: 'ready', level: 'elementary' }), 'change-and-see', 'logic-gates', 'solve-clues', 'turn on take-hold, plot')
  holds(howToPlan({ subject: 'maths', topic: 'probability', learner: 'middle school', request: 'ready', level: 'middle-school' }), 'Half the lessons or more turn on take-hold.')
  lacks(howToPlan({ subject: 'maths', topic: 'probability', learner: 'middle school', request: 'ready', level: 'middle-school' }), 'Play this one too', 'solve-clues', 'turn on take-hold, plot')
  assert.doesNotMatch(howToPlan({ subject: 'maths', topic: 'Logic puzzles', request: 'ready' }), /change-and-see/)
  for (const [subject, topic] of [['code', 'Java'], ['code', 'Python'], ['maths', 'quadratic equations']] as const) {
    const { length } = howToPlan({ subject, topic, learner: 'never wrote code', request: 'ready', level: 'beginner' })
    assert.ok(length < 11_000, `${topic}: ${length}`)
  }
})

it('has the person asked first when the request leaves too much open, and never twice', () => {
  for (const request of ['open', 'school'] as const) {
    const text = howToPlan({ subject: 'maths', topic: 'x', request })
    assert.match(text, /just start[\s\S]*task sheet[\s\S]*request "ready"/)
    lacks(text, keyOf('maths', 'high-school'))
  }
  lacks(howToPlan({ subject: 'maths', topic: 'x', request: 'ready' }), '## Ask')
  // An older MCP cannot send it, so its AI is told when to ask along with the rest.
  assert.match(howToPlan({ subject: 'maths', topic: 'x' }), /## Ask[\s\S]*## Plan/)
})

it('offers the rover to who asks for one, or for loops, also under a topic as wide as Python', () => {
  const offers = (learner: string) => howToPlan({ subject: 'code', topic: 'Python', learner, request: 'ready' }).includes('drive-rover (')
  assert.deepEqual(['Wants a rover driving on roads', 'New to while loops and if statements', 'Knows lists, wants dictionaries', 'Wants to know if it suits them'].map(offers), [true, true, false, false])
})

it('never hands Claude a question about the level, and hands it to every other app', () => {
  for (const request of ['open', 'school', undefined] as const) {
    const asked = (app?: string) => howToPlan({ subject: 'other', topic: 'guitar', request }, app).split('## Plan')[0]!
    for (const app of ['Claude', 'Claude Code', 'claude.ai']) {
      assert.doesNotMatch(asked(app), /\*\*Level|beginner, intermediate|elementary, middle/)
      assert.match(asked(app), /Never ask for a level, grade, year or age[\s\S]*they can change it/)
      assert.match(asked(app), /just start[\s\S]*task sheet/)
    }
    for (const app of ['ChatGPT', 'Gemini', undefined]) holds(asked(app), '**Level:**')
  }
})

it('knows the order of lessons for the topics asked for most', () => {
  const first = (subject: Teaching, topic: string) => orderFor(subject, topic)?.split('\n')[0]
  assert.equal(first('code', 'Java for beginners'), '# Java')
  assert.equal(first('code', 'JavaScript'), '# JavaScript')
  assert.equal(first('code', 'Python 3'), '# Python')
  assert.equal(first('code', 'HTML & CSS'), '# HTML and CSS')
  assert.equal(first('code', 'Rust'), undefined)
  assert.equal(first('language', 'Korean'), '# The first two parts, for any language')
  assert.equal(first('maths', 'solving quadratic equations'), '# Quadratics')
  assert.equal(first('maths', 'linear equations'), '# Linear equations')
  assert.equal(first('maths', 'topology'), undefined)
  // A beginner is handed the first part, and only the names of the rest.
  assert.match(orderFor('code', 'Python', 'A beginner')!, /Part 1: [\s\S]*Later parts: Many things; Your own tools\.$/)
  holds(orderFor('code', 'Python', 'Knows lists and loops well')!, 'Looping Over a List')
})

it('teaches a topic with the lesson types it uses', () => {
  const kept = (subject: Teaching, topic: string) => planKept({ ...plan(), subject, topic }, 'c1', null, lessonTypes)
  holds(kept('maths', 'Logic puzzles'), 'solve-clues')
  assert.doesNotMatch(kept('maths', 'Logic puzzles'), /build-from-tiles|plot|change-and-see/)
  assert.doesNotMatch(kept('maths', 'Percentages'), /build-from-tiles|- plot/)
  assert.match(kept('maths', 'Quadratic equations'), /- build-from-tiles[\s\S]*- plot/)
  assert.match(howToPlan({ subject: 'maths', topic: 'Logic puzzles', request: 'ready' }), /They solve, on every page[\s\S]*# Logic puzzles/)
  assert.doesNotMatch(kept('science', 'Electric circuits'), /- plot|- solve-clues/)
  holds(kept('science', 'Electric circuits'), 'circuit:true')
})

it('leaves puzzles made of clues out of a course that is not in English', () => {
  const one = plan()
  const spanish: Plan = { ...one, subject: 'maths', topic: 'logic puzzles', goal: 'Escribe un programa que saluda.', lessons: one.lessons.map(each => ({ ...each, can: 'escribir un saludo' })) }
  lacks(planKept(spanish, 'c1', null, all), 'solve-clues')
  holds(planKept({ ...spanish, goal: 'Solve any puzzle of this kind alone.' }, 'c1', null, all), 'solve-clues')
})

it('hands out the next lesson each time, and the last look at the end', () => {
  const one = plan()
  holds(planKept(one, 'c1', null, lessonTypes), 'lessonId "make-it-talk"', 'This is the opening. Write it in your own words.', 'Use 3 to 6 pages.')
  lacks(planKept(one, 'c1', null, lessonTypes), 'Lost property', 'Free delivery', 'System.out.println("Hello")', '# One whole lesson', 'Page 1 asks without that new word.')
  holds(planKept({ ...one, topic: 'Python' }, 'c1', null, lessonTypes), 'Lessons beside each other open on different kinds, and each ends with write-code.')
  lacks(planKept({ ...one, topic: 'Python' }, 'c1', null, lessonTypes), 'open and end on different kinds')
  lacks(planKept(one, 'c1', null, lessonTypes), 'Capital of France', 'when `seats`')
  // The longest thing an AI reads, so it stays short, and quotes that travel as two signs stay out of it.
  for (const subject of SUBJECT_KEYS) for (const level of LEVELS) {
    const { length } = JSON.stringify(planKept({ ...one, subject, level }, 'c1', null, lessonTypes))
    assert.ok(length < 13_500, `${subject}, ${level}: ${length}`)
  }
  holds(planGoesOn(one, 'c1', { lessons: [written('make-it-talk', order)] }, lessonTypes), 'variable (a name for a value the program keeps)', 'Lost property')
  lacks(planGoesOn(one, 'c1', { lessons: [written('make-it-talk', order)] }, lessonTypes), 'Free delivery', 'if total > 20')
  // Two lessons never open and end alike, because the next one is told how this one did.
  holds(afterLesson(one, 'c1', { lessons: [written('make-it-talk', order, ask)] }), 'Last time it opened on put-in-order and ended on choose-one: this one opens and ends on others.', 'Lost property', 'Write 7 to 9 pages.', 'From page 2 on, change what they do, not only the numbers', 'The last question does not say the mistake.', 'Use only lines this lesson and earlier lessons taught.', 'This lesson uses the new line it teaches.')
  const python = { ...one, topic: 'Python', lessons: one.lessons.map((lesson, n) => n === 1 ? { ...lesson, by: 'write-code: store a name and print it' } : lesson) }
  holds(afterLesson(python, 'c1', { lessons: [written('make-it-talk', page('r', 'read-code'), page('w', 'write-code'))] }), 'They first see a finished program on page 1.', 'They write the new line on the last page.', 'this one opens on another. It still ends with write-code.')
  lacks(afterLesson(python, 'c1', { lessons: [written('make-it-talk', page('r', 'read-code'), page('w', 'write-code'))] }), 'find it out on page 1 or 2: write-code', 'opens and ends on others')
  lacks(afterLesson(one, 'c1', { lessons: [written('make-it-talk', order, ask)] }), 'Free delivery', 'if total > 20', 'Leave out if')
  assert.match(afterLesson(one, 'c1', { lessons: [written('make-it-talk', order)] }), /1 of 3 lessons made[\s\S]*lessonId "give-it-a-name"[\s\S]*New words: variable\./)
  holds(afterLesson(one, 'c1', { lessons: one.lessons.map(({ id }) => written(id, order)) }), 'Every planned lesson is made')
  // What the learner would ask goes to the one who writes the lesson.
  holds(afterLesson(planned(lesson('Loops', { asks: 'Why does 9.2 stay on the screen?' })), 'c', { lessons: [] }), 'they wonder: "Why does 9.2 stay on the screen?"')
})

it("ends a course that makes something on one of the learner's own, and only there", () => {
  const one = plan()
  const quiz = planned(lesson('Make It Talk'), lesson('Ask a Question', { teach: 'input waits and stores what was typed' }), lesson('If and Else', { teach: 'if and else print two messages' }))
  const upTo = (n: number, topic: string, of = one) => afterLesson({ ...of, topic }, 'c1', { lessons: of.lessons.slice(0, n).map(({ id }) => written(id, order)) })
  holds(upTo(2, 'Python', quiz), "one of the learner's own")
  holds(upTo(2, 'HTML and CSS'), 'Save Page')
  lacks(upTo(1, 'Python') + upTo(2, 'Python') + upTo(2, 'Java'), "one of the learner's own")
})

it('hands out the ways of the level that was chosen, and of no other', () => {
  const told = howToPlan({ subject: 'maths', topic: 'Derivatives', level: 'elementary', request: 'ready' })
  assert.match(told, /## This level: Elementary[\s\S]*No letters for numbers/)
  lacks(told, 'Definitions are exact', 'apples')
  lacks(planKept({ ...plan(), subject: 'maths', level: 'university' }, 'c1', null, lessonTypes), '# One whole lesson')
  holds(planGoesOn({ ...plan(), subject: 'maths', level: 'university' }, 'c1', { lessons: [written('make-it-talk', order)] }, lessonTypes), 'telescoping', 'It is for Middle School; yours takes the steps, terms and questions of University.')
  // A new chat has not read what the plan was made with.
  holds(planGoesOn({ ...plan(), level: 'university' }, 'c1', { lessons: [] }, lessonTypes), 'Definitions are exact')
  assert.equal(levelOf({ subject: 'maths', key: keyOf('maths', 'middle-school') }), 'middle-school')
  holds(howToPlan({ subject: 'maths', topic: 'x' }), 'You did not say a level')
  lacks(howToPlan({ subject: 'maths', topic: 'x', level: 'university' }), 'You did not say a level')
})

it('shows a whole lesson of each subject in an answer short enough to read', () => {
  for (const way of [...SUBJECT_KEYS, 'puzzles'] as const) {
    const topic = way === 'puzzles' ? 'logic puzzles' : way
    const words = EXAMPLE_LESSONS[way].pages.flatMap(({ kind, input }) => kind === 'text' ? [...String(input.body).matchAll(/\*\*(.+?)\*\*/g)].map(([, word]) => ({ word: word!, means: 'it' })) : [])
    const made = { ...planned(lesson('One', { words })), subject: way === 'puzzles' ? 'maths' : way, topic }
    const { length } = planGoesOn(made, 'c1', { lessons: [written(made.lessons[0]!.id, order)] }, all)
    assert.ok(length < 16_000, `${way}: ${length}`)
    assert.ok(planGoesOn(made, 'c1', { lessons: [written(made.lessons[0]!.id, order)] }, all).includes('# One whole lesson'))
  }
})

/** What may be offered one day: the few, those with tap and type alone, and one only. */
const LISTS = {
  few: ['text', 'passage', 'choose-one', 'choose-many', 'build-from-tiles', 'fill-gaps', 'put-in-order', 'match-pairs', 'keypad', 'plot', 'write-code'],
  tapAndType: ['text', 'choose-one', 'keypad'],
  one: ['text', 'choose-one'],
}
const NAME = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|read-code|write-code|keypad)\b|\bplot(?= \(|:|,)|'plot'/g
const namedIn = (text: string) => [...new Set(text.match(NAME)?.map(name => name.replaceAll("'", '')) ?? [])]

for (const [list, names] of Object.entries(LISTS)) it(`says nothing of a lesson type that is not offered, on any subject: ${list}`, () => {
  const offers = offeredOf(all, names)
  for (const subject of SUBJECT_KEYS) for (const topic of ['x', 'Python', 'HTML', 'Circuits', 'Probability', 'Quadratic equations', 'Logic puzzles', 'World War Two', 'Spanish']) {
    const made = {
      subject, topic, learner: 'new to it', level: 'beginner', name: 'A Course', goal: 'Do something with it that they could not do before.', knows: [], later: [],
      lessons: ['one', 'two'].map(id => ({ id, name: id, can: 'do it', asks: 'Why is it so?', teach: 'try it', by: 'change-and-see: add bulbs until it is dim', trap: 'the wrong way', words: [] })),
    } as unknown as Plan
    const course = { lessons: [written('one', ask)] }
    const said = [howToPlan({ subject, topic, level: 'beginner', request: 'ready' }, undefined, offers), planKept(made, 'c', null, offers), planGoesOn(made, 'c', course, offers), afterLesson(made, 'c', course, offers)]
    for (const text of said) {
      assert.deepEqual(namedIn(text).filter(name => !names.includes(name)), [], `${subject}, ${topic}: ${text.slice(0, 60)}`)
      assert.doesNotMatch(text, /\{makes\}|\{asks\}|\bundefined\b| \(\)[ .]| ,|: *[.,]/)
    }
    assert.match(said[0]!, /The pages it can be learned by: [a-z]/)
  }
})

const workspacePlan = (topic: string, by = 'workspace: finish a method that adds up a sale') => ({
  subject: 'code', topic, learner: 'new to it', level: 'high-school', name: 'A Course', goal: 'Write a till.', knows: [], later: [],
  lessons: [{ id: 'one', name: 'One Sale', can: 'write a method', asks: 'How does a number come back?', teach: '`return` hands it back', by, trap: 'printing it', words: [] }, { id: 'two', name: 'Two', can: 'x', asks: 'Why?', teach: 'y', by, trap: 'z', words: [] }],
}) as unknown as Plan

it('offers a workspace on a language it runs, with that language alone and its proved example', () => {
  const kept = (topic: string) => planKept(workspacePlan(topic), 'c', null, lessonTypes)
  const row = (topic: string) => kept(topic).split('\n').find(line => line.startsWith('- workspace:'))
  holds(row('Java')!, 'Main.java runs')
  holds(kept('Java'), 'static int price', 'It is one page, a workspace, and nothing beside it.', 'read-code')
  lacks(kept('Java'), 'Write 7 to 9 pages')
  lacks(afterLesson(workspacePlan('Java'), 'c', { lessons: [written('one', page('w', 'workspace'))] }, lessonTypes), 'Write 7 to 9 pages')
  lacks(kept('Java'), 'main.py', '- run-code:', 'At most half the questions pick from a list')
  holds(row('Python')!, 'main.py runs')
  lacks(kept('Python'), 'Main.java')
  for (const topic of ['JavaScript', 'HTML', 'Git']) assert.equal(row(topic), undefined, topic)
  const asked = (topic: string) => howToPlan({ subject: 'code', topic, level: 'beginner', request: 'ready' }, undefined, lessonTypes)
  assert.match(asked('Java'), /learned by: workspace \(/)
  // Never beside a page that is written in Python, on a course about Java.
  for (const text of [kept('Java loops'), asked('Java loops')]) assert.doesNotMatch(text, /(?:drive-rover|run-code)(?: \(|:)/)
  for (const text of [kept('Python loops'), asked('Python loops')]) assert.match(text, /drive-rover(?: \(|:)/)
  // And never to tools that do not know it.
  const older = offeredOf(all, OFFERED.filter(name => name !== 'workspace'))
  for (const text of [planKept(workspacePlan('Java', 'keypad: what it prints'), 'c', null, older), howToPlan({ subject: 'code', topic: 'Java', level: 'beginner', request: 'ready' }, undefined, older)]) assert.doesNotMatch(text, /\bworkspace\b/i)
})
